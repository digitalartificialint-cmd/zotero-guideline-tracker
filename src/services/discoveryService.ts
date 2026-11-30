/**
 * Catalog discovery: for each configured organization, query PubMed, classify
 * the results and store them. Zotero-independent; providers and repository
 * are injected.
 */
import type { Organization } from "../catalog/types.ts";
import { classifyDocument, classifySiteDocument } from "../core/classifier.ts";
import { documentId } from "../core/dedup.ts";
import type { DiscoveredDocument, OrganizationCheck } from "../core/models.ts";
import type { CancelSignal } from "../net/http.ts";
import type { CrossrefWorkInfo } from "../providers/crossref.ts";
import type { PubMedSearchResult, PubMedSummary } from "../providers/pubmed.ts";
import type { SiteDocument, SiteResult } from "../providers/siteProvider.ts";
import type { SiteDiscovery } from "../catalog/types.ts";
import type { TrackingRepository } from "../storage/repository.ts";

export interface PubMedLike {
  search(
    term: string,
    opts: { retmax: number; signal?: CancelSignal },
  ): Promise<PubMedSearchResult>;
  summaries(ids: string[], signal?: CancelSignal): Promise<PubMedSummary[]>;
}

export interface CrossrefLike {
  getWork(
    doi: string,
    signal?: CancelSignal,
  ): Promise<CrossrefWorkInfo | undefined>;
}

export interface SiteLike {
  discover(cfg: SiteDiscovery, signal?: CancelSignal): Promise<SiteResult>;
}

export interface DiscoveryDeps {
  pubmed: PubMedLike;
  /** Website discovery; organizations with only a site config need it. */
  site?: SiteLike;
  crossref?: CrossrefLike;
  repository: TrackingRepository;
  now?: () => Date;
  log?: (message: string, error?: unknown) => void;
}

export interface DiscoveryOptions {
  sinceYear: number;
  maxResultsPerOrg: number;
  /** Max Crossref lookups per run (new guideline documents only). */
  crossrefLimit: number;
  signal?: CancelSignal;
  onProgress?: (p: {
    done: number;
    total: number;
    organizationId: string;
  }) => void;
}

export const DEFAULT_DISCOVERY_OPTIONS: DiscoveryOptions = {
  sinceYear: 2010,
  maxResultsPerOrg: 1000,
  crossrefLimit: 30,
};

export interface OrganizationRunResult {
  organizationId: string;
  ok: boolean;
  complete: boolean;
  found: number;
  guidelines: number;
  added: number;
  warnings: string[];
  error?: string;
}

export interface DiscoveryRunSummary {
  status: "finished" | "cancelled";
  startedAt: string;
  finishedAt: string;
  results: OrganizationRunResult[];
  crossrefChecked: number;
  crossrefFailed: number;
}

export class DiscoveryBusyError extends Error {
  constructor() {
    super("A catalog update is already running");
    this.name = "DiscoveryBusyError";
  }
}

export function buildTerm(org: Organization, sinceYear: number): string {
  if (!org.pubmed) throw new Error(`${org.id} has no PubMed configuration`);
  return `(${org.pubmed.term}) AND ${sinceYear}:3000[dp]`;
}

export function toDiscoveredDocument(
  s: PubMedSummary,
  org: Organization,
  pattern: RegExp,
  nowIso: string,
): DiscoveredDocument {
  const c = classifyDocument(s.title, s.pubTypes, pattern);
  if (
    org.pubmed?.anonymousTitles &&
    c.relevance === "guideline" &&
    !s.pubTypes.some((t) => t === "Practice Guideline" || t === "Guideline")
  ) {
    c.relevance = "related";
    c.kind = "unknown";
    c.publicationStatus = "unknown";
    c.reasons.push("not tagged as a guideline by PubMed");
  }
  const doc: DiscoveredDocument = {
    id: documentId(s),
    organizationIds: [org.id],
    title: s.title,
    pmid: s.pmid,
    pubTypes: s.pubTypes,
    relevance: c.relevance,
    kind: c.kind,
    publicationStatus: c.publicationStatus,
    classificationReasons: c.reasons,
    evidence: [
      {
        providerId: "pubmed",
        url: `https://pubmed.ncbi.nlm.nih.gov/${s.pmid}/`,
        retrievedAt: nowIso,
        evidenceText: s.pubTypes.join("; "),
      },
    ],
    firstSeenAt: nowIso,
    lastSeenAt: nowIso,
  };
  if (s.doi) doc.doi = s.doi;
  if (s.journal) doc.journal = s.journal;
  if (s.publicationDate) doc.publicationDate = s.publicationDate;
  if (s.bookAccession)
    doc.url = `https://www.ncbi.nlm.nih.gov/books/${s.bookAccession}/`;
  return doc;
}

export function toSiteDiscoveredDocument(
  s: SiteDocument,
  org: Organization,
  nowIso: string,
): DiscoveredDocument {
  const cfg = org.site!;
  const c = classifySiteDocument(
    s.title,
    new RegExp(cfg.guidelinePattern, "i"),
  );
  const doc: DiscoveredDocument = {
    id: documentId({ url: s.url }),
    organizationIds: [org.id],
    title: s.title,
    pubTypes: [],
    relevance: c.relevance,
    kind: c.kind,
    publicationStatus: c.publicationStatus,
    classificationReasons: c.reasons,
    evidence: [
      {
        providerId: "site",
        url: s.sourcePage,
        retrievedAt: nowIso,
        evidenceText: s.url,
      },
    ],
    url: s.url,
    sourcePage: s.sourcePage,
    firstSeenAt: nowIso,
    lastSeenAt: nowIso,
  };
  if (s.pdfUrl) doc.pdfUrl = s.pdfUrl;
  if (s.year) doc.publicationDate = s.year;
  if (cfg.language) doc.language = cfg.language;
  return doc;
}

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export class DiscoveryService {
  private readonly deps: DiscoveryDeps;
  private running = false;

  constructor(deps: DiscoveryDeps) {
    this.deps = deps;
  }

  get isRunning(): boolean {
    return this.running;
  }

  private now(): Date {
    return this.deps.now ? this.deps.now() : new Date();
  }

  async run(
    organizations: Organization[],
    options: Partial<DiscoveryOptions> = {},
  ): Promise<DiscoveryRunSummary> {
    if (this.running) throw new DiscoveryBusyError();
    this.running = true;
    const opts = { ...DEFAULT_DISCOVERY_OPTIONS, ...options };
    const startedAt = this.now().toISOString();
    const results: OrganizationRunResult[] = [];
    const newGuidelineIds: string[] = [];
    let status: DiscoveryRunSummary["status"] = "finished";
    try {
      const targets = organizations.filter(
        (o) =>
          o.status === "configured" && (o.pubmed || (o.site && this.deps.site)),
      );
      for (let i = 0; i < targets.length; i++) {
        if (opts.signal?.cancelled) {
          status = "cancelled";
          break;
        }
        const org = targets[i];
        let r: OrganizationRunResult;
        try {
          r = await this.runOrganization(org, opts, newGuidelineIds);
        } catch (e) {
          if (!opts.signal?.cancelled) throw e;
          status = "cancelled";
          break;
        }
        results.push(r);
        opts.onProgress?.({
          done: i + 1,
          total: targets.length,
          organizationId: org.id,
        });
      }
      const cr =
        status === "finished"
          ? await this.enrichWithCrossref(newGuidelineIds, opts)
          : { checked: 0, failed: 0 };
      const finishedAt = this.now().toISOString();
      const failed = results.filter((r) => !r.ok).length;
      await this.deps.repository.addCheckHistory({
        id: `discovery-${startedAt}`,
        startedAt,
        finishedAt,
        providerId: "catalog",
        success: status === "finished" && failed === 0,
        message: `${results.length} organizations, ${failed} failed, ${status}`,
      });
      return {
        status,
        startedAt,
        finishedAt,
        results,
        crossrefChecked: cr.checked,
        crossrefFailed: cr.failed,
      };
    } finally {
      this.running = false;
    }
  }

  private async runOrganization(
    org: Organization,
    opts: DiscoveryOptions,
    newGuidelineIds: string[],
  ): Promise<OrganizationRunResult> {
    const checkedAt = this.now().toISOString();
    const warnings: string[] = [];
    const errors: string[] = [];
    const docs: DiscoveredDocument[] = [];
    let complete = true;

    if (org.pubmed) {
      try {
        const r = await this.pubmedDocuments(org, opts, checkedAt);
        docs.push(...r.docs);
        warnings.push(...r.warnings);
        complete &&= r.complete;
      } catch (e) {
        if (opts.signal?.cancelled) throw e;
        this.deps.log?.(`PubMed discovery failed for ${org.id}`, e);
        errors.push(`PubMed: ${errorMessage(e)}`);
      }
    }
    if (org.site && this.deps.site) {
      try {
        const r = await this.deps.site.discover(org.site, opts.signal);
        warnings.push(...r.warnings);
        complete &&= r.complete;
        for (const sd of r.documents) {
          // Old reports (e.g. GINA 1995) are outside the catalog's window.
          if (sd.year && Number(sd.year) < opts.sinceYear) continue;
          docs.push(toSiteDiscoveredDocument(sd, org, checkedAt));
        }
      } catch (e) {
        if (opts.signal?.cancelled) throw e;
        this.deps.log?.(`site discovery failed for ${org.id}`, e);
        errors.push(`Site: ${errorMessage(e)}`);
      }
    }
    if (errors.length) complete = false;

    const check: OrganizationCheck = {
      organizationId: org.id,
      lastCheckedAt: checkedAt,
      complete,
      resultCount: docs.length,
      warnings,
    };
    if (complete) check.lastSuccessfulCheckAt = checkedAt;
    if (errors.length) check.error = errors.join("; ");
    let addedIds: string[] = [];
    try {
      addedIds = (await this.deps.repository.applyDiscovery(docs, check))
        .addedIds;
    } catch (e) {
      this.deps.log?.(`could not store results for ${org.id}`, e);
      errors.push(`Storage: ${errorMessage(e)}`);
    }
    const added = new Set(addedIds);
    for (const d of docs)
      if (added.has(d.id) && d.relevance === "guideline" && d.doi)
        newGuidelineIds.push(d.id);
    const result: OrganizationRunResult = {
      organizationId: org.id,
      ok: errors.length === 0,
      complete: complete && errors.length === 0,
      found: docs.length,
      guidelines: docs.filter((d) => d.relevance === "guideline").length,
      added: addedIds.length,
      warnings,
    };
    if (errors.length) result.error = errors.join("; ");
    return result;
  }

  private async pubmedDocuments(
    org: Organization,
    opts: DiscoveryOptions,
    checkedAt: string,
  ): Promise<{
    docs: DiscoveredDocument[];
    complete: boolean;
    warnings: string[];
  }> {
    const warnings: string[] = [];
    const pattern = new RegExp(org.pubmed!.titlePattern, "i");
    const term = buildTerm(org, opts.sinceYear);
    const search = await this.deps.pubmed.search(term, {
      retmax: opts.maxResultsPerOrg,
      signal: opts.signal,
    });
    let complete = true;
    if (search.count > search.ids.length) {
      complete = false;
      warnings.push(
        `PubMed reported ${search.count} results; only the newest ${search.ids.length} were fetched`,
      );
    }
    const summaries = search.ids.length
      ? await this.deps.pubmed.summaries(search.ids, opts.signal)
      : [];
    if (summaries.length < search.ids.length) {
      complete = false;
      warnings.push(
        `${search.ids.length - summaries.length} PubMed records could not be read`,
      );
    }
    // Records of another publisher are not this organization's documents
    // at all (not even "related"): leave them out.
    const publisher = org.pubmed!.publisherPattern
      ? new RegExp(org.pubmed!.publisherPattern, "i")
      : undefined;
    const docs = summaries
      .filter((s) => !publisher || publisher.test(s.journal ?? ""))
      .map((s) => toDiscoveredDocument(s, org, pattern, checkedAt));
    return { docs, complete, warnings };
  }

  private async enrichWithCrossref(
    ids: string[],
    opts: DiscoveryOptions,
  ): Promise<{ checked: number; failed: number }> {
    const crossref = this.deps.crossref;
    if (!crossref || opts.crossrefLimit <= 0) return { checked: 0, failed: 0 };
    const docs = this.deps.repository
      .listDiscovered()
      .filter((d) => ids.includes(d.id) && d.doi && !d.crossref)
      .sort((a, b) =>
        (b.publicationDate ?? "").localeCompare(a.publicationDate ?? ""),
      )
      .slice(0, opts.crossrefLimit);
    let checked = 0;
    let failed = 0;
    for (const doc of docs) {
      if (opts.signal?.cancelled) break;
      try {
        const work = await crossref.getWork(doc.doi!, opts.signal);
        const info = {
          type: work?.type,
          updateTo: work?.updateTo ?? [],
          updatedBy: work?.updatedBy ?? [],
          checkedAt: this.now().toISOString(),
        };
        if (!info.type) delete info.type;
        const retraction = info.updatedBy.find((r) =>
          /retraction|withdrawal/i.test(r.type),
        );
        await this.deps.repository.setCrossrefInfo(
          doc.id,
          info,
          retraction ? "withdrawn" : undefined,
          retraction
            ? `Crossref: ${retraction.type} notice ${retraction.doi}`
            : undefined,
        );
        checked++;
      } catch (e) {
        failed++;
        this.deps.log?.(`crossref lookup failed for ${doc.doi}`, e);
      }
    }
    return { checked, failed };
  }
}
