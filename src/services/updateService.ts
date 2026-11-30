/**
 * Check tracked guidelines for newer versions (AGENTS.md §9, Phase 5).
 * Zotero-independent: the repository, catalog, discovery and Crossref are
 * injected, so the whole flow is unit-tested in Node.
 *
 * Nothing here changes a Zotero item. Candidates are only proposals; the
 * user accepts or rejects them, and nothing is superseded automatically.
 */
import type { Catalog, Organization } from "../catalog/types.ts";
import {
  deriveStatus,
  matchCandidates,
  normalizeDate,
  topicTokens,
} from "../core/matcher.ts";
import type { CandidateMatch, CandidateState } from "../core/matcher.ts";
import type {
  DiscoveredDocument,
  GuidelineFamily,
  GuidelineVersion,
  TrackedItem,
  TrackingStatus,
  UpdateCandidate,
} from "../core/models.ts";
import type { CancelSignal } from "../net/http.ts";
import { normalizeDocUrl } from "../providers/siteLinks.ts";
import type { CrossrefLike, DiscoveryRunSummary } from "./discoveryService.ts";
import type { TrackingRepository } from "../storage/repository.ts";

export interface DiscoveryLike {
  run(
    orgs: Organization[],
    opts: { signal?: CancelSignal },
  ): Promise<DiscoveryRunSummary>;
}

export interface UpdateDeps {
  repository: TrackingRepository;
  catalog: Catalog;
  discovery?: DiscoveryLike;
  crossref?: CrossrefLike;
  now?: () => Date;
  log?: (message: string, error?: unknown) => void;
}

export interface UpdateCheckOptions {
  /** Re-run catalog discovery for the organizations involved first. */
  refreshCatalog: boolean;
  signal?: CancelSignal;
  onProgress?: (p: {
    phase: "catalog" | "crossref" | "match";
    done: number;
    total: number;
  }) => void;
}

export interface ItemCheckResult {
  libraryId: number;
  itemKey: string;
  title: string;
  status: TrackingStatus;
  organizationIds: string[];
  newCandidates: number;
  pendingCandidates: number;
}

export interface UpdateCheckSummary {
  status: "finished" | "cancelled";
  items: ItemCheckResult[];
  catalogErrors: string[];
  /** Organizations refreshed in step 2 and those that failed or were partial. */
  catalogOrganizations?: number;
  failedOrganizations?: string[];
}

export function candidateId(
  t: { libraryId: number; itemKey: string },
  documentId: string,
): string {
  return `${t.libraryId}/${t.itemKey}|${documentId}`;
}

export function trackedVersionId(t: {
  libraryId: number;
  itemKey: string;
}): string {
  return `item:${t.libraryId}/${t.itemKey}`;
}

export function documentVersionId(documentId: string): string {
  return `doc:${documentId}`;
}

function urlKey(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    return normalizeDocUrl(url);
  } catch {
    return undefined;
  }
}

/** The catalog document of a tracked item (by DOI, PMID or URL). */
export function findCatalogDocument(
  t: TrackedItem,
  docs: DiscoveredDocument[],
): DiscoveredDocument | undefined {
  const u = urlKey(t.url);
  return (
    (t.doi ? docs.find((d) => d.doi === t.doi) : undefined) ??
    (t.pmid ? docs.find((d) => d.pmid === t.pmid) : undefined) ??
    (u ? docs.find((d) => urlKey(d.url) === u) : undefined)
  );
}

/**
 * Organizations of a tracked guideline that is not in the catalog: an
 * organization whose PubMed title pattern matches, or whose short name
 * (3+ letters) appears as a word in the title. Several may match (joint
 * guidelines).
 */
export function inferOrganizations(title: string, catalog: Catalog): string[] {
  const out: string[] = [];
  for (const o of catalog.organizations) {
    let hit = false;
    if (o.pubmed && !o.pubmed.anonymousTitles) {
      try {
        hit = new RegExp(o.pubmed.titlePattern, "i").test(title);
      } catch {
        hit = false;
      }
    }
    if (!hit && /^[A-Z]{3,}$/.test(o.shortName))
      hit = new RegExp(`(^|[^A-Za-z])${o.shortName}([^A-Za-z]|$)`).test(title);
    if (!hit && o.name.length > 12)
      hit = title.toLowerCase().includes(o.name.toLowerCase());
    if (hit) out.push(o.id);
  }
  return out;
}

function slug(words: string[]): string {
  return words.slice(0, 6).join("-") || "untitled";
}

/**
 * Words to drop from topics: organization acronyms only. Full names are not
 * used: they contain topic words ("European Society of Hypertension").
 */
export function organizationWords(catalog: Catalog): string[] {
  return catalog.organizations.map((o) => o.shortName);
}

function storedToState(c: UpdateCandidate): CandidateState {
  return {
    status: c.status,
    match: {
      documentId: c.documentId ?? c.candidateVersionId,
      score: c.confidence,
      kind: c.kind ?? "unknown",
      relation: c.relation ?? "newer-version",
      features: c.features ?? {
        organization: 0,
        topic: 0,
        documentType: 0,
        title: 0,
        officialRelationship: 0,
      },
      reasons: c.reasons,
    },
  };
}

/** Recompute a tracked item's status from its stored candidates. */
export function statusFromStored(
  t: TrackedItem,
  candidates: UpdateCandidate[],
  trackedWithdrawn: boolean,
): { status: TrackingStatus; reasons: string[] } {
  const mine = candidates.filter(
    (c) => c.libraryId === t.libraryId && c.itemKey === t.itemKey,
  );
  const complete =
    !!t.lastCheckedAt && t.lastCheckedAt === t.lastSuccessfulCheckAt;
  return deriveStatus(mine.map(storedToState), {
    checkComplete: complete,
    trackedWithdrawn,
  });
}

function isWithdrawn(
  doc: DiscoveredDocument | undefined,
  updatedBy: Array<{ type: string }>,
): boolean {
  return (
    doc?.publicationStatus === "withdrawn" ||
    updatedBy.some((r) => /retraction|withdrawal/i.test(r.type))
  );
}

export class UpdateService {
  private readonly deps: UpdateDeps;
  private running = false;

  constructor(deps: UpdateDeps) {
    this.deps = deps;
  }

  get isRunning(): boolean {
    return this.running;
  }

  private nowIso(): string {
    return (this.deps.now ? this.deps.now() : new Date()).toISOString();
  }

  async check(
    items: TrackedItem[],
    opts: UpdateCheckOptions,
  ): Promise<UpdateCheckSummary> {
    if (this.running) throw new Error("An update check is already running");
    this.running = true;
    try {
      return await this.checkInner(items, opts);
    } finally {
      this.running = false;
    }
  }

  private async checkInner(
    items: TrackedItem[],
    opts: UpdateCheckOptions,
  ): Promise<UpdateCheckSummary> {
    const { repository: repo, catalog } = this.deps;
    const orgWords = organizationWords(catalog);
    const catalogErrors: string[] = [];

    // 1. Organizations per item.
    let docs = repo.listDiscovered();
    const orgsOf = new Map<string, string[]>();
    for (const t of items) {
      const doc = findCatalogDocument(t, docs);
      const ids = doc?.organizationIds.length
        ? doc.organizationIds
        : t.organizationIds?.length
          ? t.organizationIds
          : inferOrganizations(t.title, catalog);
      orgsOf.set(trackedVersionId(t), ids);
    }

    // 2. Refresh the catalog for those organizations.
    const failedOrgs = new Set<string>();
    let catalogOrganizations = 0;
    if (opts.refreshCatalog && this.deps.discovery) {
      const wanted = new Set([...orgsOf.values()].flat());
      const orgs = catalog.organizations.filter(
        (o) => wanted.has(o.id) && o.status === "configured",
      );
      if (orgs.length) {
        opts.onProgress?.({ phase: "catalog", done: 0, total: orgs.length });
        const run = await this.deps.discovery.run(orgs, {
          signal: opts.signal,
        });
        for (const r of run.results)
          if (!r.ok || !r.complete) {
            failedOrgs.add(r.organizationId);
            if (r.error) catalogErrors.push(`${r.organizationId}: ${r.error}`);
          }
        catalogOrganizations = orgs.length;
        if (run.status === "cancelled")
          return { status: "cancelled", items: [], catalogErrors };
      }
      docs = repo.listDiscovered();
    }

    // 3. Crossref relations of the tracked DOIs.
    const relations = new Map<string, Array<{ doi: string; type: string }>>();
    let crossrefFailed = false;
    if (this.deps.crossref) {
      const withDoi = items.filter((t) => t.doi);
      for (let i = 0; i < withDoi.length; i++) {
        if (opts.signal?.cancelled)
          return { status: "cancelled", items: [], catalogErrors };
        const t = withDoi[i];
        opts.onProgress?.({
          phase: "crossref",
          done: i,
          total: withDoi.length,
        });
        try {
          const w = await this.deps.crossref.getWork(t.doi!, opts.signal);
          relations.set(t.doi!, w?.updatedBy ?? []);
        } catch (e) {
          crossrefFailed = true;
          this.deps.log?.(`crossref failed for ${t.doi}`, e);
        }
      }
    }

    // 4. Match and store, item by item.
    const results: ItemCheckResult[] = [];
    const stored = repo.listCandidates();
    for (let i = 0; i < items.length; i++) {
      if (opts.signal?.cancelled)
        return { status: "cancelled", items: results, catalogErrors };
      opts.onProgress?.({ phase: "match", done: i, total: items.length });
      const t = items[i];
      results.push(
        await this.checkItem(t, {
          docs,
          orgIds: orgsOf.get(trackedVersionId(t)) ?? [],
          failedOrgs,
          updatedBy: t.doi ? relations.get(t.doi) : undefined,
          crossrefFailed: !!t.doi && !relations.has(t.doi) && crossrefFailed,
          orgWords,
          stored,
        }),
      );
    }
    return {
      status: "finished",
      items: results,
      catalogErrors,
      catalogOrganizations,
      failedOrganizations: [...failedOrgs],
    };
  }

  private async checkItem(
    t: TrackedItem,
    ctx: {
      docs: DiscoveredDocument[];
      orgIds: string[];
      failedOrgs: Set<string>;
      updatedBy?: Array<{ doi: string; type: string }>;
      crossrefFailed: boolean;
      orgWords: string[];
      stored: UpdateCandidate[];
    },
  ): Promise<ItemCheckResult> {
    const { repository: repo, catalog } = this.deps;
    const now = this.nowIso();
    const ownDoc = findCatalogDocument(t, ctx.docs);
    const orgIds = ctx.orgIds;
    const matches: CandidateMatch[] = matchCandidates(
      {
        title: t.title,
        doi: t.doi,
        pmid: t.pmid,
        url: t.url,
        date: normalizeDate(t.date) ?? ownDoc?.publicationDate,
        organizationIds: orgIds,
        catalogId: ownDoc?.id,
        updatedBy: ctx.updatedBy,
      },
      ctx.docs,
      ctx.orgWords,
    );

    // Completeness: every organization configured and checked completely.
    const orgs = orgIds
      .map((id) => catalog.organizations.find((o) => o.id === id))
      .filter((o): o is Organization => !!o);
    const reasons: string[] = [];
    let complete = orgIds.length > 0 && !ctx.crossrefFailed;
    if (!orgIds.length)
      reasons.push(
        "organization could not be identified from the catalog or the title",
      );
    for (const o of orgs) {
      const check = repo.getOrganizationCheck(o.id);
      if (o.status !== "configured") {
        complete = false;
        reasons.push(
          `${o.shortName}: not checked automatically yet (link only)`,
        );
      } else if (ctx.failedOrgs.has(o.id) || !check?.complete) {
        complete = false;
        reasons.push(`${o.shortName}: last catalog check incomplete or failed`);
      }
    }
    if (ctx.crossrefFailed) reasons.push("Crossref could not be reached");

    // Family and versions.
    const topic = topicTokens(t.title, ctx.orgWords);
    const primaryOrg = orgIds[0];
    const family: GuidelineFamily | undefined = primaryOrg
      ? {
          id: `${primaryOrg}:${slug(topic)}`,
          organizationId: primaryOrg,
          topic: topic.join(" "),
          aliases: [t.title],
          trackingEnabled: true,
          lastCheckedAt: now,
          ...(complete ? { lastSuccessfulCheckAt: now } : {}),
        }
      : undefined;
    const familyId = family?.id ?? `unassigned:${t.libraryId}/${t.itemKey}`;
    const versions: GuidelineVersion[] = [
      {
        id: trackedVersionId(t),
        familyId,
        title: t.title,
        kind: ownDoc?.kind ?? "unknown",
        publicationStatus: ownDoc?.publicationStatus ?? "unknown",
        evidence: ownDoc?.evidence ?? [],
        zoteroItemKey: t.itemKey,
        zoteroLibraryId: t.libraryId,
        discoveredAt: t.trackedAt,
        ...(t.doi ? { doi: t.doi } : {}),
        ...(t.pmid ? { pmid: t.pmid } : {}),
        ...((normalizeDate(t.date) ?? ownDoc?.publicationDate)
          ? {
              publicationDate: normalizeDate(t.date) ?? ownDoc?.publicationDate,
            }
          : {}),
      },
    ];
    const candidates: UpdateCandidate[] = [];
    for (const m of matches) {
      const d = ctx.docs.find((x) => x.id === m.documentId)!;
      const vId = documentVersionId(d.id);
      versions.push({
        id: vId,
        familyId,
        title: d.title,
        kind: d.kind,
        publicationStatus: d.publicationStatus,
        evidence: d.evidence,
        discoveredAt: d.firstSeenAt,
        ...(d.publicationDate ? { publicationDate: d.publicationDate } : {}),
        ...(d.doi ? { doi: d.doi } : {}),
        ...(d.pmid ? { pmid: d.pmid } : {}),
        ...(d.url ? { officialUrl: d.url } : {}),
        ...(d.pdfUrl ? { pdfUrl: d.pdfUrl } : {}),
        ...(m.relation === "newer-version" && m.kind === "focused-update"
          ? { updates: [trackedVersionId(t)] }
          : {}),
      });
      candidates.push({
        id: candidateId(t, d.id),
        familyId,
        previousVersionId: trackedVersionId(t),
        candidateVersionId: vId,
        confidence: m.score,
        reasons: m.reasons,
        status: "pending",
        detectedAt: now,
        lastSeenAt: now,
        libraryId: t.libraryId,
        itemKey: t.itemKey,
        documentId: d.id,
        kind: m.kind,
        relation: m.relation,
        features: m.features,
      });
    }

    // Status: fresh matches with stored decisions, plus earlier accepted ones.
    const storedById = new Map(ctx.stored.map((c) => [c.id, c]));
    const states: CandidateState[] = matches.map((m) => ({
      match: m,
      status: storedById.get(candidateId(t, m.documentId))?.status ?? "pending",
    }));
    for (const c of ctx.stored)
      if (
        c.libraryId === t.libraryId &&
        c.itemKey === t.itemKey &&
        c.status === "accepted" &&
        !matches.some((m) => candidateId(t, m.documentId) === c.id)
      )
        states.push(storedToState(c));
    const derived = deriveStatus(states, {
      checkComplete: complete,
      trackedWithdrawn: isWithdrawn(ownDoc, ctx.updatedBy ?? []),
    });

    const { newCandidateIds } = await repo.applyUpdateCheck({
      libraryId: t.libraryId,
      itemKey: t.itemKey,
      family,
      versions,
      candidates,
      tracked: {
        status: derived.status,
        statusReasons: [...derived.reasons, ...reasons],
        organizationIds: orgIds,
        lastCheckedAt: now,
        ...(complete ? { lastSuccessfulCheckAt: now } : {}),
      },
    });
    return {
      libraryId: t.libraryId,
      itemKey: t.itemKey,
      title: t.title,
      status: derived.status,
      organizationIds: orgIds,
      newCandidates: newCandidateIds.length,
      pendingCandidates: states.filter((s) => s.status === "pending").length,
    };
  }
}
