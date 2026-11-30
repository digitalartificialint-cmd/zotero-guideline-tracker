import type { ComparisonRecord } from "../compare/types.ts";
import type {
  CheckHistoryEntry,
  CrossrefInfo,
  DiscoveredDocument,
  GuidelineFamily,
  GuidelineVersion,
  OrganizationCheck,
  TrackingStatus,
  UpdateCandidate,
  PublicationStatus,
  SchedulerState,
  StoreData,
  TrackedItem,
} from "../core/models.ts";
import { mergeDiscovered } from "../core/dedup.ts";
import { itemRefKey } from "../core/normalizer.ts";
import type { JsonStorage, LoadOutcome } from "./jsonStorage.ts";

export type AddResult = "added" | "already-tracked";
export type RemoveResult = "removed" | "not-tracked";

/**
 * In-memory view of the store plus a single-writer queue. All mutations go
 * through `mutate`, which serializes them and persists before resolving.
 * If a save fails, the in-memory state is rolled back.
 */
export class TrackingRepository {
  private data: StoreData | undefined;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly storage: JsonStorage;
  loadOutcome: LoadOutcome | undefined;

  constructor(storage: JsonStorage) {
    this.storage = storage;
  }

  async init(): Promise<LoadOutcome> {
    const { data, outcome } = await this.storage.load();
    this.data = data;
    this.loadOutcome = outcome;
    return outcome;
  }

  get isReady(): boolean {
    return this.data !== undefined;
  }

  /** Loaded and not opened read-only (e.g. a file from a newer plugin). */
  get isWritable(): boolean {
    return this.isReady && this.loadOutcome?.status !== "read-only";
  }

  private get state(): StoreData {
    if (!this.data) throw new Error("Repository not initialized");
    return this.data;
  }

  isTracked(libraryId: number, itemKey: string): boolean {
    const key = itemRefKey(libraryId, itemKey);
    return this.state.trackedItems.some(
      (t) => itemRefKey(t.libraryId, t.itemKey) === key,
    );
  }

  getTracked(libraryId: number, itemKey: string): TrackedItem | undefined {
    return this.state.trackedItems.find(
      (t) => t.libraryId === libraryId && t.itemKey === itemKey,
    );
  }

  listTracked(): TrackedItem[] {
    return this.state.trackedItems.map((t) => ({ ...t }));
  }

  private mutate<T>(fn: (draft: StoreData) => T): Promise<T> {
    const run = async () => {
      const before = this.state;
      const draft: StoreData = JSON.parse(JSON.stringify(before));
      const result = fn(draft);
      if (JSON.stringify(draft) === JSON.stringify(before)) return result;
      await this.storage.save(draft);
      this.data = draft;
      return result;
    };
    const p = this.queue.then(run, run);
    this.queue = p.catch(() => undefined);
    return p;
  }

  addTracked(item: TrackedItem): Promise<AddResult> {
    return this.mutate((d) => {
      const exists = d.trackedItems.some(
        (t) => t.libraryId === item.libraryId && t.itemKey === item.itemKey,
      );
      if (exists) return "already-tracked";
      d.trackedItems.push({ ...item });
      return "added";
    });
  }

  removeTracked(libraryId: number, itemKey: string): Promise<RemoveResult> {
    return this.mutate((d) => {
      const before = d.trackedItems.length;
      d.trackedItems = d.trackedItems.filter(
        (t) => !(t.libraryId === libraryId && t.itemKey === itemKey),
      );
      return d.trackedItems.length < before ? "removed" : "not-tracked";
    });
  }

  listDiscovered(): DiscoveredDocument[] {
    return this.state.discovered.map((d) => ({ ...d }));
  }

  getOrganizationCheck(id: string): OrganizationCheck | undefined {
    const c = this.state.organizationChecks.find(
      (x) => x.organizationId === id,
    );
    return c ? { ...c } : undefined;
  }

  /**
   * Store one organization's discovery result. Documents are merged by
   * PMID/DOI; the check record keeps the previous lastSuccessfulCheckAt when
   * this run failed.
   */
  applyDiscovery(
    documents: DiscoveredDocument[],
    check: OrganizationCheck,
  ): Promise<{ addedIds: string[] }> {
    return this.mutate((d) => {
      const merged = mergeDiscovered(d.discovered, documents);
      d.discovered = merged.documents;
      const prev = d.organizationChecks.find(
        (c) => c.organizationId === check.organizationId,
      );
      const next: OrganizationCheck = { ...check };
      if (!next.lastSuccessfulCheckAt && prev?.lastSuccessfulCheckAt)
        next.lastSuccessfulCheckAt = prev.lastSuccessfulCheckAt;
      next.failureCount = check.error ? (prev?.failureCount ?? 0) + 1 : 0;
      d.organizationChecks = [
        ...d.organizationChecks.filter(
          (c) => c.organizationId !== check.organizationId,
        ),
        next,
      ];
      return { addedIds: merged.addedIds };
    });
  }

  setCrossrefInfo(
    documentId: string,
    info: CrossrefInfo,
    statusOverride?: PublicationStatus,
    reason?: string,
  ): Promise<void> {
    return this.mutate((d) => {
      const doc = d.discovered.find((x) => x.id === documentId);
      if (!doc) return;
      doc.crossref = info;
      if (statusOverride) doc.publicationStatus = statusOverride;
      if (reason && !doc.classificationReasons.includes(reason))
        doc.classificationReasons.push(reason);
    });
  }

  addCheckHistory(entry: CheckHistoryEntry, keep = 200): Promise<void> {
    return this.mutate((d) => {
      d.checkHistory = [...d.checkHistory, entry].slice(-keep);
    });
  }

  // ---- Phase 5: update tracking ----

  listCandidates(): UpdateCandidate[] {
    return this.state.candidates.map((c) => ({ ...c }));
  }

  listFamilies(): GuidelineFamily[] {
    return this.state.families.map((f) => ({ ...f }));
  }

  listVersions(): GuidelineVersion[] {
    return this.state.versions.map((v) => ({ ...v }));
  }

  /**
   * Store the result of an update check for one tracked item: its family
   * and versions (upserted by id), its candidates (new ones added, known
   * ones refreshed; a user decision is never reset) and its status.
   */
  applyUpdateCheck(r: {
    libraryId: number;
    itemKey: string;
    family?: GuidelineFamily;
    versions: GuidelineVersion[];
    candidates: UpdateCandidate[];
    tracked: {
      status: TrackingStatus;
      statusReasons: string[];
      organizationIds: string[];
      lastCheckedAt: string;
      lastSuccessfulCheckAt?: string;
    };
  }): Promise<{ newCandidateIds: string[] }> {
    return this.mutate((d) => {
      const t = d.trackedItems.find(
        (x) => x.libraryId === r.libraryId && x.itemKey === r.itemKey,
      );
      if (!t) return { newCandidateIds: [] };
      if (r.family) {
        const i = d.families.findIndex((f) => f.id === r.family!.id);
        if (i < 0) d.families.push({ ...r.family });
        else
          d.families[i] = {
            ...d.families[i],
            ...r.family,
            aliases: [
              ...new Set([...d.families[i].aliases, ...r.family.aliases]),
            ],
            lastSuccessfulCheckAt:
              r.family.lastSuccessfulCheckAt ??
              d.families[i].lastSuccessfulCheckAt,
          };
        t.familyId = r.family.id;
      }
      for (const v of r.versions) {
        const i = d.versions.findIndex((x) => x.id === v.id);
        if (i < 0) d.versions.push({ ...v });
        else d.versions[i] = { ...d.versions[i], ...v };
      }
      const newCandidateIds: string[] = [];
      for (const c of r.candidates) {
        const i = d.candidates.findIndex((x) => x.id === c.id);
        if (i < 0) {
          d.candidates.push({ ...c });
          newCandidateIds.push(c.id);
        } else {
          const old = d.candidates[i];
          d.candidates[i] = {
            ...old,
            ...c,
            status: old.status,
            detectedAt: old.detectedAt,
            decidedAt: old.decidedAt,
            acceptedItemKey: old.acceptedItemKey,
          };
          for (const k of ["decidedAt", "acceptedItemKey"] as const)
            if (d.candidates[i][k] === undefined) delete d.candidates[i][k];
        }
      }
      t.status = r.tracked.status;
      t.statusReasons = r.tracked.statusReasons;
      t.organizationIds = r.tracked.organizationIds;
      t.lastCheckedAt = r.tracked.lastCheckedAt;
      if (r.tracked.lastSuccessfulCheckAt)
        t.lastSuccessfulCheckAt = r.tracked.lastSuccessfulCheckAt;
      return { newCandidateIds };
    });
  }

  /** Record the user's decision on a candidate, and the resulting status. */
  decideCandidate(
    id: string,
    decision: "accepted" | "rejected" | "pending",
    opts: {
      now: string;
      acceptedItemKey?: string;
      tracked?: { status: TrackingStatus; statusReasons: string[] };
      supersedes?: { newVersionId: string; oldVersionId: string };
    },
  ): Promise<boolean> {
    return this.mutate((d) => {
      const c = d.candidates.find((x) => x.id === id);
      if (!c) return false;
      c.status = decision;
      if (decision === "pending") {
        delete c.decidedAt;
        delete c.acceptedItemKey;
      } else c.decidedAt = opts.now;
      if (opts.acceptedItemKey) c.acceptedItemKey = opts.acceptedItemKey;
      if (opts.tracked && c.libraryId !== undefined && c.itemKey) {
        const t = d.trackedItems.find(
          (x) => x.libraryId === c.libraryId && x.itemKey === c.itemKey,
        );
        if (t) {
          t.status = opts.tracked.status;
          t.statusReasons = opts.tracked.statusReasons;
        }
      }
      if (opts.supersedes) {
        const v = d.versions.find(
          (x) => x.id === opts.supersedes!.newVersionId,
        );
        if (v) {
          v.supersedes = [
            ...new Set([...(v.supersedes ?? []), opts.supersedes.oldVersionId]),
          ];
          if (opts.acceptedItemKey) v.zoteroItemKey = opts.acceptedItemKey;
        }
      }
      return true;
    });
  }

  // ---- Phase 7: scheduler ----

  listOrganizationChecks(): OrganizationCheck[] {
    return this.state.organizationChecks.map((c) => ({ ...c }));
  }

  getSchedulerState(): SchedulerState {
    return { ...this.state.scheduler };
  }

  setSchedulerState(s: SchedulerState): Promise<void> {
    return this.mutate((d) => {
      d.scheduler = { ...s };
    });
  }

  listNotified(): Set<string> {
    return new Set(this.state.notified);
  }

  /** Remember notified keys; the oldest are dropped past `keep`. */
  markNotified(keys: string[], keep = 5000): Promise<void> {
    return this.mutate((d) => {
      const known = new Set(d.notified);
      const add = keys.filter((k) => !known.has(k));
      if (add.length) d.notified = [...d.notified, ...add].slice(-keep);
    });
  }

  // ---- Phase 8: comparisons ----

  getComparison(id: string): ComparisonRecord | undefined {
    const c = this.state.comparisons.find((x) => x.id === id);
    return c ? JSON.parse(JSON.stringify(c)) : undefined;
  }

  listComparisons(): ComparisonRecord[] {
    return this.state.comparisons.map((c) => JSON.parse(JSON.stringify(c)));
  }

  /** Insert or replace by id; the oldest are dropped past `keep`. */
  saveComparison(rec: ComparisonRecord, keep = 300): Promise<void> {
    return this.mutate((d) => {
      d.comparisons = [
        ...d.comparisons.filter((c) => c.id !== rec.id),
        JSON.parse(JSON.stringify(rec)),
      ].slice(-keep);
    });
  }

  /** Wait for all queued writes (used on shutdown). */
  flush(): Promise<void> {
    return this.queue.then(() => undefined);
  }
}
