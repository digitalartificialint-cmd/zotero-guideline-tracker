/**
 * Pure view model for the guideline dashboard (AGENTS.md §10, Phase 6):
 * summary counts, filters, one row per tracked guideline, version history
 * of its family, match evidence and problems with the sources. No DOM, no
 * Zotero, so everything here is unit-tested in Node.
 */
import type {
  DiscoveredDocument,
  GuidelineFamily,
  GuidelineKind,
  GuidelineVersion,
  OrganizationCheck,
  TrackedItem,
  TrackingStatus,
  UpdateCandidate,
} from "../core/models.ts";
import type { Organization } from "../catalog/types.ts";
import { REVIEW_SCORE, STRONG_SCORE } from "../core/matcher.ts";

export type RowStatus = TrackingStatus | "not-checked";

/** "attention": anything the user should look at; else one status. */
export type StatusFilter = "attention" | "all" | RowStatus;

export interface DashboardFilter {
  status: StatusFilter;
  /** Organization id, or "" for all. */
  organizationId: string;
  query: string;
}

export interface DashboardData {
  tracked: TrackedItem[];
  candidates: UpdateCandidate[];
  docs: DiscoveredDocument[];
  families: GuidelineFamily[];
  versions: GuidelineVersion[];
  organizations: Organization[];
  organizationCheck: (id: string) => OrganizationCheck | undefined;
}

export interface CandidateView {
  candidate: UpdateCandidate;
  doc?: DiscoveredDocument;
}

export interface DashboardRow {
  key: string;
  tracked: TrackedItem;
  status: RowStatus;
  family?: GuidelineFamily;
  organizations: Organization[];
  /** Pending first (highest score first), then decided ones. */
  candidates: CandidateView[];
  pending: number;
  /** The candidate shown in the table: best pending, else last accepted. */
  shown?: CandidateView;
  /** How the organization's documents are found. */
  sources: Array<"pubmed" | "site" | "link-only">;
}

export interface DashboardCounts {
  tracked: number;
  pending: number;
  byStatus: Record<RowStatus, number>;
  lastCheck?: string;
  lastSuccessfulCheck?: string;
}

export interface SourceProblem {
  organizationId: string;
  shortName: string;
  kind: "failed" | "incomplete" | "never-checked" | "link-only";
  message?: string;
  lastCheckedAt?: string;
  /** Tracked guidelines affected. */
  affected: number;
}

export const ROW_STATUSES: RowStatus[] = [
  "withdrawn",
  "update-available",
  "partial-update",
  "review-required",
  "unknown",
  "not-checked",
  "superseded",
  "current",
];

const ATTENTION: RowStatus[] = [
  "withdrawn",
  "update-available",
  "partial-update",
  "review-required",
];

export function rowKey(t: { libraryId: number; itemKey: string }): string {
  return `${t.libraryId}/${t.itemKey}`;
}

export function strength(score: number): "strong" | "review" | "weak" {
  return score >= STRONG_SCORE
    ? "strong"
    : score >= REVIEW_SCORE
      ? "review"
      : "weak";
}

export function needsAttention(r: DashboardRow): boolean {
  return r.pending > 0 || ATTENTION.includes(r.status);
}

export function fold(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i");
}

function candidatesOf(
  t: TrackedItem,
  all: UpdateCandidate[],
  byDoc: Map<string, DiscoveredDocument>,
): CandidateView[] {
  return all
    .filter((c) => c.libraryId === t.libraryId && c.itemKey === t.itemKey)
    .sort(
      (a, b) =>
        Number(b.status === "pending") - Number(a.status === "pending") ||
        b.confidence - a.confidence ||
        (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""),
    )
    .map((c) => ({
      candidate: c,
      doc: c.documentId ? byDoc.get(c.documentId) : undefined,
    }));
}

export function buildRows(data: DashboardData): DashboardRow[] {
  const byDoc = new Map(data.docs.map((d) => [d.id, d]));
  const families = new Map(data.families.map((f) => [f.id, f]));
  const orgs = new Map(data.organizations.map((o) => [o.id, o]));
  return data.tracked.map((t) => {
    const candidates = candidatesOf(t, data.candidates, byDoc);
    const pending = candidates.filter((c) => c.candidate.status === "pending");
    const accepted = candidates
      .filter((c) => c.candidate.status === "accepted")
      .sort((a, b) =>
        (b.candidate.decidedAt ?? "").localeCompare(
          a.candidate.decidedAt ?? "",
        ),
      );
    const organizations = (t.organizationIds ?? [])
      .map((id) => orgs.get(id))
      .filter((o): o is Organization => !!o);
    const sources = [
      ...new Set(
        organizations.map((o) =>
          o.status !== "configured"
            ? ("link-only" as const)
            : o.method === "site"
              ? ("site" as const)
              : ("pubmed" as const),
        ),
      ),
    ];
    return {
      key: rowKey(t),
      tracked: t,
      status: t.status ?? "not-checked",
      family: t.familyId ? families.get(t.familyId) : undefined,
      organizations,
      candidates,
      pending: pending.length,
      shown: pending[0] ?? accepted[0],
      sources,
    };
  });
}

function matchesQuery(r: DashboardRow, words: string[]): boolean {
  if (!words.length) return true;
  const text = fold(
    [
      r.tracked.title,
      r.tracked.doi ?? "",
      r.tracked.pmid ?? "",
      r.family?.topic ?? "",
      ...r.organizations.flatMap((o) => [o.shortName, o.name]),
      ...r.candidates.map((c) => c.doc?.title ?? ""),
    ].join(" "),
  );
  return words.every((w) => text.includes(w));
}

export function filterRows(
  rows: DashboardRow[],
  f: DashboardFilter,
): DashboardRow[] {
  const words = fold(f.query.trim()).split(/\s+/).filter(Boolean);
  return rows
    .filter((r) =>
      f.status === "all"
        ? true
        : f.status === "attention"
          ? needsAttention(r)
          : r.status === f.status,
    )
    .filter(
      (r) =>
        !f.organizationId ||
        r.organizations.some((o) => o.id === f.organizationId),
    )
    .filter((r) => matchesQuery(r, words))
    .sort(
      (a, b) =>
        ROW_STATUSES.indexOf(a.status) - ROW_STATUSES.indexOf(b.status) ||
        b.pending - a.pending ||
        a.tracked.title.localeCompare(b.tracked.title),
    );
}

export function countRows(rows: DashboardRow[]): DashboardCounts {
  const byStatus = Object.fromEntries(
    ROW_STATUSES.map((s) => [s, 0]),
  ) as Record<RowStatus, number>;
  for (const r of rows) byStatus[r.status]++;
  const latest = (xs: Array<string | undefined>) =>
    xs
      .filter((x): x is string => !!x)
      .sort()
      .at(-1);
  return {
    tracked: rows.length,
    pending: rows.reduce((n, r) => n + r.pending, 0),
    byStatus,
    lastCheck: latest(rows.map((r) => r.tracked.lastCheckedAt)),
    lastSuccessfulCheck: latest(
      rows.map((r) => r.tracked.lastSuccessfulCheckAt),
    ),
  };
}

/** Organizations of tracked guidelines, most used first. */
export function organizationOptions(
  rows: DashboardRow[],
): Array<{ organization: Organization; count: number }> {
  const m = new Map<string, { organization: Organization; count: number }>();
  for (const r of rows)
    for (const o of r.organizations) {
      const e = m.get(o.id) ?? { organization: o, count: 0 };
      e.count++;
      m.set(o.id, e);
    }
  return [...m.values()].sort(
    (a, b) =>
      b.count - a.count ||
      a.organization.shortName.localeCompare(b.organization.shortName),
  );
}

/**
 * Sources that make results unreliable: organizations of tracked guidelines
 * whose last catalog check failed or was incomplete, that were never
 * checked, or that are only links (no automatic source).
 */
export function sourceProblems(
  rows: DashboardRow[],
  check: (id: string) => OrganizationCheck | undefined,
): SourceProblem[] {
  const out = new Map<string, SourceProblem>();
  for (const r of rows)
    for (const o of r.organizations) {
      const prev = out.get(o.id);
      if (prev) {
        prev.affected++;
        continue;
      }
      const c = check(o.id);
      let p: SourceProblem | undefined;
      if (o.status !== "configured")
        p = {
          organizationId: o.id,
          shortName: o.shortName,
          kind: "link-only",
          affected: 1,
        };
      else if (!c)
        p = {
          organizationId: o.id,
          shortName: o.shortName,
          kind: "never-checked",
          affected: 1,
        };
      else if (c.error || !c.lastSuccessfulCheckAt)
        p = {
          organizationId: o.id,
          shortName: o.shortName,
          kind: "failed",
          message: c.error ?? c.warnings[0],
          lastCheckedAt: c.lastCheckedAt,
          affected: 1,
        };
      else if (!c.complete)
        p = {
          organizationId: o.id,
          shortName: o.shortName,
          kind: "incomplete",
          message: c.warnings[0],
          lastCheckedAt: c.lastCheckedAt,
          affected: 1,
        };
      if (p) out.set(o.id, p);
    }
  const order: SourceProblem["kind"][] = [
    "failed",
    "incomplete",
    "never-checked",
    "link-only",
  ];
  return [...out.values()].sort(
    (a, b) =>
      order.indexOf(a.kind) - order.indexOf(b.kind) ||
      b.affected - a.affected ||
      a.shortName.localeCompare(b.shortName),
  );
}

// ---- version history ----

export type HistoryRole =
  | "this"
  | "tracked"
  | "candidate-pending"
  | "candidate-accepted"
  | "candidate-rejected"
  | "known";

export interface HistoryEntry {
  versionId: string;
  title: string;
  date?: string;
  kind: GuidelineKind;
  role: HistoryRole;
  /** A later accepted full revision replaced this version. */
  superseded: boolean;
  /** Only part of an earlier version (focused update). */
  partial: boolean;
  zotero?: { libraryId: number; itemKey: string };
  doi?: string;
  pmid?: string;
  url?: string;
}

function sameDocument(a: GuidelineVersion, b: GuidelineVersion): boolean {
  if (a.doi && b.doi && a.doi.toLowerCase() === b.doi.toLowerCase())
    return true;
  if (a.pmid && b.pmid && a.pmid === b.pmid) return true;
  return (
    !!a.zoteroItemKey &&
    a.zoteroItemKey === b.zoteroItemKey &&
    a.zoteroLibraryId === b.zoteroLibraryId
  );
}

/**
 * Versions of the tracked guideline's family, newest first: the tracked item
 * itself, other tracked editions, candidates (with the user's decision) and
 * accepted versions. The same document found as a candidate and later
 * tracked appears once.
 */
export function versionHistory(
  row: DashboardRow,
  data: Pick<DashboardData, "versions" | "candidates" | "tracked">,
): HistoryEntry[] {
  const t = row.tracked;
  const familyId = t.familyId;
  const own = `item:${t.libraryId}/${t.itemKey}`;
  const versions = data.versions.filter((v) =>
    familyId ? v.familyId === familyId : v.id === own,
  );
  const candidateByVersion = new Map<string, UpdateCandidate>();
  for (const c of data.candidates)
    if (c.libraryId === t.libraryId && c.itemKey === t.itemKey)
      candidateByVersion.set(c.candidateVersionId, c);
  const supersededIds = new Set<string>();
  for (const v of versions)
    for (const s of v.supersedes ?? []) supersededIds.add(s);
  const trackedKeys = new Set(
    data.tracked.map((x) => `${x.libraryId}/${x.itemKey}`),
  );

  const role = (v: GuidelineVersion): HistoryRole => {
    if (v.id === own) return "this";
    const c = candidateByVersion.get(v.id);
    if (c) return `candidate-${c.status}` as HistoryRole;
    if (
      v.zoteroItemKey &&
      trackedKeys.has(`${v.zoteroLibraryId}/${v.zoteroItemKey}`)
    )
      return "tracked";
    return "known";
  };
  const rank: HistoryRole[] = [
    "this",
    "candidate-accepted",
    "tracked",
    "candidate-pending",
    "candidate-rejected",
    "known",
  ];

  const merged: Array<{
    v: GuidelineVersion;
    role: HistoryRole;
    ids: string[];
  }> = [];
  for (const v of versions) {
    const r = role(v);
    const same = merged.find((m) => sameDocument(m.v, v));
    if (!same) {
      merged.push({ v, role: r, ids: [v.id] });
      continue;
    }
    same.ids.push(v.id);
    // Keep the more telling role and fill gaps from the other copy.
    if (rank.indexOf(r) < rank.indexOf(same.role)) same.role = r;
    same.v = {
      ...v,
      ...same.v,
      zoteroItemKey: same.v.zoteroItemKey ?? v.zoteroItemKey,
      zoteroLibraryId: same.v.zoteroLibraryId ?? v.zoteroLibraryId,
      publicationDate: same.v.publicationDate ?? v.publicationDate,
      officialUrl: same.v.officialUrl ?? v.officialUrl,
    };
  }

  return merged
    .map(({ v, role, ids }) => ({
      versionId: v.id,
      title: v.title,
      date: v.publicationDate,
      kind: v.kind,
      role,
      superseded: ids.some((id) => supersededIds.has(id)),
      partial: !!v.updates?.length,
      zotero:
        v.zoteroItemKey && v.zoteroLibraryId !== undefined
          ? { libraryId: v.zoteroLibraryId, itemKey: v.zoteroItemKey }
          : undefined,
      doi: v.doi,
      pmid: v.pmid,
      url: v.officialUrl,
    }))
    .sort(
      (a, b) =>
        (b.date ?? "").localeCompare(a.date ?? "") ||
        rank.indexOf(a.role) - rank.indexOf(b.role),
    );
}

// ---- evidence ----

export interface EvidenceLine {
  key:
    | "organization"
    | "topic"
    | "documentType"
    | "title"
    | "officialRelationship";
  weight: number;
  /** 0..1 */
  value: number;
}

const WEIGHTS: Record<EvidenceLine["key"], number> = {
  organization: 0.25,
  topic: 0.3,
  documentType: 0.15,
  title: 0.15,
  officialRelationship: 0.15,
};

/** The §9 score broken down into its parts, for the detail view. */
export function evidenceLines(c: UpdateCandidate): EvidenceLine[] {
  if (!c.features) return [];
  return (Object.keys(WEIGHTS) as EvidenceLine["key"][]).map((key) => ({
    key,
    weight: WEIGHTS[key],
    value: Math.max(0, Math.min(1, c.features![key])),
  }));
}

/** Best link for a document: PubMed, DOI, then the site URL. */
export function documentUrl(d: {
  pmid?: string;
  doi?: string;
  url?: string;
}): string | undefined {
  if (d.pmid) return `https://pubmed.ncbi.nlm.nih.gov/${d.pmid}/`;
  if (d.doi) return `https://doi.org/${d.doi}`;
  return d.url;
}

/**
 * Official page for a tracked guideline: its own catalog document's site
 * link, else DOI/PubMed, else the item's URL, else the organization site.
 */
export function officialUrl(
  row: DashboardRow,
  ownDoc?: DiscoveredDocument,
): string | undefined {
  return (
    ownDoc?.url ??
    documentUrl({ doi: row.tracked.doi, pmid: row.tracked.pmid }) ??
    row.tracked.url ??
    row.organizations.find((o) => o.officialUrl)?.officialUrl
  );
}
