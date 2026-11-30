/**
 * Zotero side of update tracking: run checks with progress, keep the
 * plugin's status tags in step, and carry out the user's accept / reject
 * decisions. Nothing is superseded, imported or tagged without a user
 * action; existing item metadata is never changed.
 */
import { CATALOG } from "../catalog/catalogData.ts";
import { buildTrackedItem } from "../core/itemMetadata.ts";
import type {
  TrackedItem,
  TrackingStatus,
  UpdateCandidate,
} from "../core/models.ts";
import { getString } from "../utils/locale";
import { getPref } from "../utils/prefs";
import { LibraryIndex } from "../zotero/libraryIndex.ts";
import {
  ZGT_TAGS,
  addPluginTag,
  relateItems,
  setStatusTag,
} from "../zotero/itemManager.ts";
import { attachFullTextPdf } from "../zotero/pdfManager.ts";
import { getClients } from "./clients.ts";
import { getCatalogRepository, getDiscoveryService } from "./catalogService.ts";
import { importDocuments } from "./importService.ts";
import { notify } from "./notificationService.ts";
import { pdfDeps } from "./pdfService.ts";
import {
  UpdateService,
  documentVersionId,
  findCatalogDocument,
  statusFromStored,
  trackedVersionId,
} from "./updateService.ts";
import type { UpdateCheckSummary } from "./updateService.ts";

let service: UpdateService | undefined;
let signal: { cancelled: boolean } | undefined;
const listeners = new Set<() => void>();

export function onUpdatesChanged(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function emit(): void {
  for (const cb of listeners) {
    try {
      cb();
    } catch (e) {
      ztoolkit.log("updates listener failed", e);
    }
  }
}

export function resetUpdateService(): void {
  if (signal) signal.cancelled = true;
  service = undefined;
  listeners.clear();
}

export function isUpdateCheckRunning(): boolean {
  return !!service?.isRunning;
}

export function cancelUpdateCheck(): void {
  if (signal) signal.cancelled = true;
}

const STATUS_TAG: Partial<Record<TrackingStatus, string>> = {
  current: ZGT_TAGS.current,
  "update-available": ZGT_TAGS.updateAvailable,
  // A focused update leaves the guideline valid but needs a look.
  "partial-update": ZGT_TAGS.reviewRequired,
  "review-required": ZGT_TAGS.reviewRequired,
  superseded: ZGT_TAGS.superseded,
  withdrawn: ZGT_TAGS.withdrawn,
  // "unknown": no status tag at all — a failed check is not "current".
};

function zItem(libraryId: number, itemKey: string): Zotero.Item | undefined {
  const it = Zotero.Items.getByLibraryAndKey(libraryId, itemKey);
  return it && !it.deleted ? (it as Zotero.Item) : undefined;
}

async function syncStatusTag(
  t: { libraryId: number; itemKey: string },
  status: TrackingStatus,
) {
  const item = zItem(t.libraryId, t.itemKey);
  if (!item) return;
  try {
    await setStatusTag(item, STATUS_TAG[status]);
  } catch (e) {
    ztoolkit.log("status tag failed", t.itemKey, e);
  }
}

function getService(): UpdateService | undefined {
  const repo = getCatalogRepository();
  if (!repo?.isReady) return undefined;
  service ??= new UpdateService({
    repository: repo,
    catalog: CATALOG,
    discovery: getDiscoveryService(),
    crossref: getClients().crossref,
    log: (m, e) => ztoolkit.log(m, e instanceof Error ? e.message : e),
  });
  return service;
}

/** Tracked records of the given Zotero items (or all tracked items). */
function trackedFor(items?: Zotero.Item[]): TrackedItem[] {
  const repo = getCatalogRepository()!;
  if (!items) return repo.listTracked();
  return items
    .map((i) => repo.getTracked(i.libraryID, i.key))
    .filter((t): t is TrackedItem => !!t);
}

/**
 * Check tracked guidelines (default: all) for newer versions. Refreshes the
 * catalog for the organizations involved first.
 */
export interface RunUpdateOptions {
  /** Automatic run: no progress window and no "busy" notices. */
  quiet?: boolean;
  /** Default true; false when the catalog was refreshed just before. */
  refreshCatalog?: boolean;
}

/** Minimal stand-in for the progress window in quiet runs. */
const SILENT_POPUP = {
  changeLine: (_: unknown) => SILENT_POPUP,
  startCloseTimer: (_: number) => SILENT_POPUP,
};

export async function runUpdateCheck(
  items?: Zotero.Item[],
  opts: RunUpdateOptions = {},
): Promise<UpdateCheckSummary | undefined> {
  const say = (text: string, type: "default" | "fail") => {
    if (!opts.quiet) notify(text, type);
  };
  const repo = getCatalogRepository();
  const svc = getService();
  if (!repo?.isReady || !svc || repo.loadOutcome?.status === "read-only") {
    say(getString("catalog-storage-not-ready"), "fail");
    return undefined;
  }
  if (svc.isRunning) {
    say(getString("upd-busy"), "default");
    return undefined;
  }
  const tracked = trackedFor(items);
  if (!tracked.length) {
    say(getString("upd-none-tracked"), "default");
    return undefined;
  }
  const popup = opts.quiet
    ? SILENT_POPUP
    : new ztoolkit.ProgressWindow(addon.data.config.addonName, {
        closeOnClick: false,
        closeTime: -1,
      })
        .createLine({
          text: getString("upd-start", { args: { count: tracked.length } }),
          type: "default",
          progress: 0,
        })
        .show();
  signal = { cancelled: false };
  emit();
  try {
    const summary = await svc.check(tracked, {
      refreshCatalog: opts.refreshCatalog ?? true,
      signal,
      onProgress: ({ phase, done, total }) =>
        popup.changeLine({
          progress: total ? Math.round((done / total) * 100) : 0,
          text: getString(`upd-phase-${phase}` as any, {
            args: { done, total },
          }),
        }),
    });
    for (const r of summary.items) await syncStatusTag(r, r.status);
    const count = (s: TrackingStatus) =>
      summary.items.filter((r) => r.status === s).length;
    popup.changeLine({
      progress: 100,
      type: summary.status === "cancelled" ? "default" : "success",
      text:
        summary.status === "cancelled"
          ? getString("upd-cancelled")
          : getString("upd-done", {
              args: {
                checked: summary.items.length,
                available: count("update-available"),
                review: count("review-required") + count("partial-update"),
                unknown: count("unknown"),
                newCandidates: summary.items.reduce(
                  (n, r) => n + r.newCandidates,
                  0,
                ),
              },
            }),
    });
    return summary;
  } catch (e) {
    if (opts.quiet) throw e;
    popup.changeLine({
      progress: 100,
      type: "fail",
      text: getString("error-generic", { args: { message: String(e) } }),
    });
    return undefined;
  } finally {
    signal = undefined;
    popup.startCloseTimer(12000);
    emit();
  }
}

function trackedOf(c: UpdateCandidate): TrackedItem | undefined {
  if (c.libraryId === undefined || !c.itemKey) return undefined;
  return getCatalogRepository()?.getTracked(c.libraryId, c.itemKey);
}

function withdrawnNow(t: TrackedItem): boolean {
  return t.status === "withdrawn";
}

/** Status of the tracked item if `c` gets `decision`. */
function statusAfter(
  t: TrackedItem,
  c: UpdateCandidate,
  decision: UpdateCandidate["status"],
) {
  const repo = getCatalogRepository()!;
  const all = repo
    .listCandidates()
    .map((x) => (x.id === c.id ? { ...x, status: decision } : x));
  const ownDoc = findCatalogDocument(t, repo.listDiscovered());
  return statusFromStored(
    t,
    all,
    ownDoc?.publicationStatus === "withdrawn" || withdrawnNow(t),
  );
}

export async function rejectCandidate(c: UpdateCandidate): Promise<void> {
  await decide(c, "rejected");
}

export async function resetCandidate(c: UpdateCandidate): Promise<void> {
  await decide(c, "pending");
}

async function decide(c: UpdateCandidate, decision: "rejected" | "pending") {
  const repo = getCatalogRepository();
  const t = trackedOf(c);
  if (!repo || !t) return;
  const s = statusAfter(t, c, decision);
  await repo.decideCandidate(c.id, decision, {
    now: new Date().toISOString(),
    tracked: { status: s.status, statusReasons: s.reasons },
  });
  await syncStatusTag(t, s.status);
  emit();
}

export type AcceptResult =
  | { ok: true; itemID: number; imported: boolean; pdf: string }
  | { ok: false; error: string };

/**
 * Accept a candidate: add the new document to Zotero (or reuse the copy
 * already in the library), download its full-text PDF if allowed, relate
 * old and new items, tag them, and record the decision. The old item is
 * kept unchanged apart from its plugin tags and the "related" link.
 */
export async function acceptCandidate(
  c: UpdateCandidate,
): Promise<AcceptResult> {
  const repo = getCatalogRepository();
  const t = trackedOf(c);
  if (!repo || !t) return { ok: false, error: "tracked item not found" };
  const doc = repo.listDiscovered().find((d) => d.id === c.documentId);
  if (!doc) return { ok: false, error: "catalog document not found" };
  const oldItem = zItem(t.libraryId, t.itemKey);
  if (!oldItem) return { ok: false, error: getString("upd-item-missing") };
  if (!Zotero.Libraries.isEditable(t.libraryId))
    return { ok: false, error: "library is read-only" };

  const index = await LibraryIndex.build(t.libraryId);
  let newID = index.find(doc);
  let imported = false;
  let pdf = "skipped";
  const wantPdf = getPref("downloadPdf") !== false;
  if (newID === undefined) {
    const oldCollections = oldItem.getCollections();
    const results = await importDocuments([doc], index, repo, {
      libraryID: t.libraryId,
      findPdf: wantPdf,
      pdf: pdfDeps(),
      institutionFor: (d) =>
        CATALOG.organizations.find((o) => o.id === d.organizationIds[0])?.name,
      // Same collection as the version it replaces.
      collectionFor: async () => oldCollections[0],
    });
    const r = results.get(doc.id);
    if (!r || r.status === "failed")
      return {
        ok: false,
        error: r?.status === "failed" ? r.error : "import failed",
      };
    newID = r.itemID;
    imported = r.status === "imported";
    if (r.status === "imported") pdf = r.pdf;
  } else if (wantPdf) {
    const existing = Zotero.Items.get(newID) as Zotero.Item;
    const r = await attachFullTextPdf(existing, doc, pdfDeps());
    pdf = r.status === "added" || r.status === "exists" ? "added" : r.status;
  }
  const newItem = Zotero.Items.get(newID) as Zotero.Item;

  // Track the new version too.
  try {
    if (!repo.isTracked(newItem.libraryID, newItem.key)) {
      await repo.addTracked(buildTrackedItem(newItem, new Date()));
      await addPluginTag(newItem, ZGT_TAGS.tracked);
    }
  } catch (e) {
    ztoolkit.log("track accepted item failed", e);
  }
  try {
    await relateItems(oldItem, newItem);
  } catch (e) {
    ztoolkit.log("relate items failed", e);
  }

  const kindTag =
    c.relation !== "newer-version"
      ? undefined
      : c.kind === "focused-update"
        ? ZGT_TAGS.focusedUpdate
        : c.kind === "draft"
          ? ZGT_TAGS.draft
          : undefined;
  if (kindTag) await addPluginTag(newItem, kindTag);
  const fullRevision =
    c.relation === "newer-version" &&
    (c.kind === "full-guideline" || c.kind === "unknown");
  if (fullRevision) await setStatusTag(newItem, ZGT_TAGS.current);

  const s = statusAfter(t, c, "accepted");
  await repo.decideCandidate(c.id, "accepted", {
    now: new Date().toISOString(),
    acceptedItemKey: newItem.key,
    tracked: { status: s.status, statusReasons: s.reasons },
    ...(fullRevision
      ? {
          supersedes: {
            newVersionId: documentVersionId(doc.id),
            oldVersionId: trackedVersionId(t),
          },
        }
      : {}),
  });
  await syncStatusTag(t, s.status);
  emit();
  return { ok: true, itemID: newItem.id, imported, pdf };
}
