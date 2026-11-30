import type { ComparisonRecord } from "../compare/types.ts";

/**
 * Domain models (AGENTS.md §7). Phase 1 only persists TrackedItem; the other
 * types are declared now so the storage schema has a stable shape, but no
 * code creates families, versions or candidates yet.
 */

export type GuidelineKind =
  | "full-guideline"
  | "focused-update"
  | "corrigendum"
  | "supplement"
  | "consensus"
  | "executive-summary"
  | "draft"
  | "retraction"
  | "unknown";

export type PublicationStatus = "final" | "draft" | "withdrawn" | "unknown";

export type TrackingStatus =
  | "current"
  | "update-available"
  | "partial-update"
  | "superseded"
  | "withdrawn"
  | "unknown"
  | "review-required";

export interface GuidelineFamily {
  id: string;
  organizationId: string;
  topic: string;
  aliases: string[];
  officialUrl?: string;
  trackingEnabled: boolean;
  lastCheckedAt?: string;
  lastSuccessfulCheckAt?: string;
}

export interface SourceEvidence {
  providerId: string;
  url: string;
  retrievedAt: string;
  evidenceText?: string;
}

export interface GuidelineVersion {
  id: string;
  familyId: string;
  title: string;
  publicationDate?: string;
  effectiveDate?: string;
  versionLabel?: string;
  kind: GuidelineKind;
  publicationStatus: PublicationStatus;
  doi?: string;
  pmid?: string;
  officialUrl?: string;
  pdfUrl?: string;
  supersedes?: string[];
  updates?: string[];
  evidence: SourceEvidence[];
  zoteroItemKey?: string;
  zoteroLibraryId?: number;
  discoveredAt: string;
}

export interface UpdateCandidate {
  id: string;
  familyId: string;
  previousVersionId?: string;
  candidateVersionId: string;
  /** Heuristic score, not a calibrated probability. */
  confidence: number;
  reasons: string[];
  status: "pending" | "accepted" | "rejected";
  detectedAt: string;
  // ---- Phase 5 additions (schema 4) ----
  /** Tracked Zotero item the candidate belongs to. */
  libraryId?: number;
  itemKey?: string;
  /** Catalog document (DiscoveredDocument.id) of the candidate. */
  documentId?: string;
  kind?: GuidelineKind;
  relation?: "newer-version" | "correction" | "retraction";
  features?: {
    organization: number;
    topic: number;
    documentType: number;
    title: number;
    officialRelationship: number;
  };
  /** Last time a check still found this candidate. */
  lastSeenAt?: string;
  decidedAt?: string;
  /** Zotero item created or reused when the candidate was accepted. */
  acceptedItemKey?: string;
}

export interface TrackedItem {
  libraryId: number;
  itemKey: string;
  title: string;
  doi?: string;
  pmid?: string;
  date?: string;
  url?: string;
  familyId?: string;
  trackedAt: string;
  // ---- Phase 5 additions (schema 4) ----
  status?: TrackingStatus;
  statusReasons?: string[];
  /** Organizations the tracked guideline was attributed to. */
  organizationIds?: string[];
  lastCheckedAt?: string;
  lastSuccessfulCheckAt?: string;
}

export interface CheckHistoryEntry {
  id: string;
  startedAt: string;
  finishedAt?: string;
  providerId?: string;
  success: boolean;
  message?: string;
}

/** Shape of the local JSON data file. */
export interface StoreData {
  schemaVersion: number;
  trackedItems: TrackedItem[];
  families: GuidelineFamily[];
  versions: GuidelineVersion[];
  candidates: UpdateCandidate[];
  checkHistory: CheckHistoryEntry[];
  discovered: DiscoveredDocument[];
  organizationChecks: OrganizationCheck[];
  /** Phase 7: automatic check state (schema 5). */
  scheduler: SchedulerState;
  /** Phase 7: keys already notified ("cand:<id>", "doc:<id>", …). */
  notified: string[];
  /** Phase 8: review state of version comparisons (schema 6). */
  comparisons: ComparisonRecord[];
}

export interface SchedulerState {
  /** Last automatic run that got as far as checking (success or not). */
  lastRunAt?: string;
  lastSuccessAt?: string;
  /** Consecutive failed automatic runs (backoff). */
  failures: number;
  /** Last automatic full catalog refresh. */
  lastCatalogRunAt?: string;
  lastError?: string;
}

// ---- Phase 2: catalog discovery ----

export type DocumentRelevance = "guideline" | "related";

export interface CrossrefRelationRef {
  doi: string;
  type: string;
}

export interface CrossrefInfo {
  type?: string;
  updateTo: CrossrefRelationRef[];
  updatedBy: CrossrefRelationRef[];
  checkedAt: string;
}

/** A document found by catalog discovery; not yet a curated GuidelineVersion. */
export interface DiscoveredDocument {
  /**
   * `pmid:<n>` if a PMID exists, else `doi:<doi>`, else `url:<normalized
   * document URL>` for documents found on an organization's website.
   */
  id: string;
  organizationIds: string[];
  title: string;
  pmid?: string;
  doi?: string;
  journal?: string;
  /** YYYY, YYYY-MM or YYYY-MM-DD. */
  publicationDate?: string;
  pubTypes: string[];
  relevance: DocumentRelevance;
  kind: GuidelineKind;
  publicationStatus: PublicationStatus;
  classificationReasons: string[];
  evidence: SourceEvidence[];
  crossref?: CrossrefInfo;
  /** Document link from the organization's site (PDF or landing page). */
  url?: string;
  /** Set only when robots.txt allows fetching this PDF. */
  pdfUrl?: string;
  /** Listing page the link was found on. */
  sourcePage?: string;
  /** ISO 639-1 language of a site document. */
  language?: string;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface OrganizationCheck {
  organizationId: string;
  lastCheckedAt: string;
  lastSuccessfulCheckAt?: string;
  /** False when the provider returned a partial list or failed. */
  complete: boolean;
  resultCount: number;
  warnings: string[];
  error?: string;
  /** Consecutive failed checks (schema 5; missing = 0). */
  failureCount?: number;
}
