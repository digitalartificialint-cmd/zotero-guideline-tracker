/**
 * Update matching (AGENTS.md §9). Compares a tracked guideline with catalog
 * documents of the same organization and scores possible newer versions.
 *
 * Rules kept from the spec:
 * - Weights are uncalibrated heuristics; the score is not a probability.
 * - Without an official relationship (Crossref update relation) the maximum
 *   score is 85, so such candidates always need manual review.
 * - Organization mismatch is never compensated by text similarity.
 * - A publication date alone never creates a "supersedes" relation.
 * - Drafts never replace a final version; a focused update or a
 *   corrigendum does not invalidate the whole guideline.
 */
import type {
  DiscoveredDocument,
  GuidelineKind,
  TrackingStatus,
} from "./models.ts";
import { stripCorrectionPrefix } from "./classifier.ts";

export interface MatchFeatures {
  organization: number;
  topic: number;
  documentType: number;
  title: number;
  officialRelationship: number;
}

const weights: MatchFeatures = {
  organization: 0.25,
  topic: 0.3,
  documentType: 0.15,
  title: 0.15,
  officialRelationship: 0.15,
};

export function calculateMatchScore(features: MatchFeatures): number {
  let score = 0;
  for (const key of Object.keys(weights) as (keyof MatchFeatures)[]) {
    const value = features[key];
    if (!Number.isFinite(value) || value < 0 || value > 1)
      throw new Error(`Invalid feature: ${key}`);
    score += value * weights[key];
  }
  return Math.round(score * 100);
}

export const STRONG_SCORE = 90;
export const REVIEW_SCORE = 70;
/** Candidates below this are not stored at all. */
export const MIN_CANDIDATE_SCORE = 60;
/** Topic similarity a candidate needs at minimum. */
export const MIN_TOPIC = 0.6;

// ---- text normalisation ----

function fold(s: string): string {
  return s
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i");
}

/**
 * Words that say what kind of document it is or who wrote it, not what it
 * is about. Organization acronyms are added per call.
 */
const GENERIC_WORDS = new Set(
  (
    "a an the of for and or in on with by from to at as its their into " +
    "guideline guidelines guidance clinical practice recommendation recommendations " +
    "statement statements consensus report position paper scientific update updated " +
    "focused executive summary full text version part section chapter edition " +
    "management diagnosis diagnostic treatment therapy care prevention evaluation " +
    "developed collaboration endorsed task force members writing committee group " +
    "society association college american european international world national " +
    "academy federation council organization organisation institute joint " +
    "evidence based evidencebased new revised revision living " +
    "adult adults patients patient people standards medical introduction " +
    "abridged primary physicians physician clinicians " +
    "kilavuz kilavuzu kilavuzlari klavuz klavuzu rehber rehberi rehberleri " +
    "tani tedavi ve ile icin uzlasi raporu rapor ulusal turkiye turk dernegi"
  ).split(/\s+/),
);

function words(title: string): string[] {
  return fold(title)
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter(Boolean);
}

/**
 * The part of a title that names the topic: correction prefix, bracketed
 * acronyms and co-author / report boilerplate removed.
 */
export function topicPhrase(title: string): string {
  let t = stripCorrectionPrefix(title.trim()).base;
  t = t.replace(/^\[(.*)\]\.?$/, "$1");
  // Section numbers ("15. Diabetes Care in the Hospital").
  t = t.replace(/^\s*\d{1,2}\.\s+/, "");
  t = t.replace(/\([^)]*\)/g, " ");
  t = t.replace(
    /\b(developed (in collaboration with|by)|endorsed by|in collaboration with|with the special contribution|by the task force|of the task force|the task force for)\b.*$/i,
    " ",
  );
  t = t.replace(
    /[:.]\s*(an? |the )?(report|guideline|statement|scientific statement|clinical practice guideline|official|joint|consensus|position|update|executive summary|summary)\b.*$/i,
    " ",
  );
  return t;
}

/** Topic words of a title: no years, numbers, generic or organization words. */
export function topicTokens(title: string, orgWords: string[] = []): string[] {
  // Short fragments of names ("T.C.", "D.") must not remove "B" or "C".
  const org = new Set(
    orgWords.flatMap((w) => words(w)).filter((w) => w.length > 2),
  );
  const out: string[] = [];
  for (const w of words(topicPhrase(title))) {
    // Years and long numbers are not topics; "type 1"/"type 2" are.
    if (/^\d{3,}$/.test(w)) continue;
    // Single letters matter (hepatitis B vs C); a possessive "s" does not.
    if (w === "s") continue;
    if (GENERIC_WORDS.has(w) || org.has(w)) continue;
    if (!out.includes(w)) out.push(w);
  }
  return out;
}

/**
 * Token weights from how often a word appears in an organization's titles
 * (inverse document frequency): "diabetes" in ADA titles or "kidney" in
 * KDIGO titles say little, "pregnancy" or "anemia" say a lot.
 */
export function topicWeights(topics: string[][]): Map<string, number> {
  const df = new Map<string, number>();
  for (const t of topics)
    for (const w of new Set(t)) df.set(w, (df.get(w) ?? 0) + 1);
  const n = topics.length;
  const out = new Map<string, number>();
  for (const [w, f] of df) out.set(w, Math.log((n + 1) / f));
  return out;
}

/**
 * Topic similarity: mostly weighted containment of the smaller topic in the
 * larger (long titles carry extra words), partly weighted Dice. If both
 * titles have their own words and those are at least as specific as the
 * shared ones (probiotics vs prebiotics, hepatitis B vs C, type 1 vs 2,
 * diabetes in pregnancy vs diabetes advocacy), or one title adds much more
 * specific content than it shares, they are different guidelines and the
 * similarity is cut.
 */
export function topicSimilarity(
  a: string[],
  b: string[],
  weights?: Map<string, number>,
): number {
  if (!a.length || !b.length) return 0;
  const wt = (w: string) => Math.max(weights?.get(w) ?? 1, 0.05);
  const sum = (xs: string[]) => xs.reduce((n, w) => n + wt(w), 0);
  const A = new Set(a);
  const B = new Set(b);
  const common = a.filter((w) => B.has(w));
  const onlyA = a.filter((w) => !B.has(w));
  const onlyB = b.filter((w) => !A.has(w));
  const sc = sum(common);
  const containment = sc / Math.min(sum(a), sum(b));
  const dice = (2 * sc) / (sum(a) + sum(b));
  let sim = Math.min(1, 0.7 * containment + 0.3 * dice);
  // One topic inside the other, but the longer one is mostly about
  // something more specific (hepatitis C in CKD vs CKD; CKD-MBD vs CKD).
  if (sc > 0 && Math.max(sum(onlyA), sum(onlyB)) > 1.5 * sc) sim *= 0.4;
  else if (onlyA.length && onlyB.length) {
    const maxCommon = common.length ? Math.max(...common.map(wt)) : 0;
    const short = (w: string) => w.length <= 2;
    if (
      (Math.max(...onlyA.map(wt)) >= maxCommon &&
        Math.max(...onlyB.map(wt)) >= maxCommon) ||
      (onlyA.some(short) && onlyB.some(short))
    )
      sim *= 0.4;
  }
  return sim;
}

function trigrams(s: string): Map<string, number> {
  const t = ` ${words(s)
    .filter((w) => !/^\d+$/.test(w))
    .join(" ")} `;
  const m = new Map<string, number>();
  for (let i = 0; i < t.length - 2; i++) {
    const g = t.slice(i, i + 3);
    m.set(g, (m.get(g) ?? 0) + 1);
  }
  return m;
}

/** Dice coefficient over character trigrams, years ignored. */
export function titleSimilarity(a: string, b: string): number {
  const A = trigrams(stripCorrectionPrefix(a).base);
  const B = trigrams(stripCorrectionPrefix(b).base);
  let common = 0;
  let total = 0;
  for (const [g, n] of A) {
    common += Math.min(n, B.get(g) ?? 0);
    total += n;
  }
  for (const n of B.values()) total += n;
  return total ? (2 * common) / total : 0;
}

/** How much a candidate of this kind can stand for a new version. */
export const KIND_WEIGHT: Record<GuidelineKind, number> = {
  "full-guideline": 1,
  "focused-update": 0.8,
  retraction: 1,
  corrigendum: 0.6,
  consensus: 0.5,
  "executive-summary": 0.3,
  supplement: 0.3,
  draft: 0.3,
  unknown: 0.4,
};

// ---- matching ----

export interface TrackedDocument {
  title: string;
  doi?: string;
  pmid?: string;
  url?: string;
  /** YYYY, YYYY-MM or YYYY-MM-DD. */
  date?: string;
  organizationIds: string[];
  /** Catalog document of the tracked item itself, if known. */
  catalogId?: string;
  /** Crossref relations of the tracked DOI. */
  updatedBy?: Array<{ doi: string; type: string }>;
}

export interface CandidateMatch {
  documentId: string;
  score: number;
  features: MatchFeatures;
  kind: GuidelineKind;
  /** The candidate corrects or retracts the tracked document itself. */
  relation: "newer-version" | "correction" | "retraction";
  reasons: string[];
}

/**
 * Comparable date from free text: "2024-08-30" / "2024-08" / "2024" kept
 * (Zotero's "-00" parts dropped), otherwise the first plausible year in the
 * string ("August 30, 2024" → "2024").
 */
export function normalizeDate(s?: string): string | undefined {
  if (!s) return undefined;
  const iso = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(s.trim());
  if (iso) {
    let out = iso[1];
    if (iso[2] && iso[2] !== "00") {
      out += `-${iso[2]}`;
      if (iso[3] && iso[3] !== "00") out += `-${iso[3]}`;
    }
    return out;
  }
  return /(?<!\d)(19\d\d|20\d\d)(?!\d)/.exec(s)?.[1];
}

function yearOf(date?: string): number | undefined {
  const y = Number(date?.slice(0, 4));
  return Number.isFinite(y) && y > 1900 ? y : undefined;
}

/** True if a is later than b; unknown dates are not later. */
function isLater(a?: string, b?: string): boolean | undefined {
  if (!a || !b) return undefined;
  const n = Math.min(a.length, b.length, 7);
  const x = a.slice(0, n);
  const y = b.slice(0, n);
  if (x !== y) return x > y;
  return a.length > n && b.length > n ? a > b : false;
}

/** Years named in two titles do not contradict each other. */
function sameEditionYear(a: string, b: string): boolean {
  const y = (s: string) =>
    /(?<!\d)(19\d\d|20\d\d)(?!\d)/.exec(stripCorrectionPrefix(s).base)?.[1];
  const ya = y(a);
  const yb = y(b);
  return !ya || !yb || ya === yb;
}

function sameDocument(t: TrackedDocument, d: DiscoveredDocument): boolean {
  return (
    (!!t.catalogId && t.catalogId === d.id) ||
    (!!t.doi && t.doi === d.doi) ||
    (!!t.pmid && t.pmid === d.pmid)
  );
}

function officialRelation(
  t: TrackedDocument,
  d: DiscoveredDocument,
): { value: number; reason?: string; retraction?: boolean } {
  if (!t.doi || !d.doi) return { value: 0 };
  const fromTracked = t.updatedBy?.find((r) => r.doi === d.doi);
  const fromCandidate = d.crossref?.updateTo.find((r) => r.doi === t.doi);
  const rel = fromTracked ?? fromCandidate;
  if (!rel) return { value: 0 };
  return {
    value: 1,
    reason: `Crossref: ${rel.type} relation between ${t.doi} and ${d.doi}`,
    retraction: /retraction|withdrawal/i.test(rel.type),
  };
}

export function matchCandidates(
  tracked: TrackedDocument,
  documents: DiscoveredDocument[],
  orgWords: string[] = [],
): CandidateMatch[] {
  if (!tracked.organizationIds.length) return [];
  const orgs = new Set(tracked.organizationIds);
  const tTopic = topicTokens(tracked.title, orgWords);
  const orgDocs = documents.filter((d) =>
    d.organizationIds.some((o) => orgs.has(o)),
  );
  const topics = new Map(
    orgDocs.map((d) => [d.id, topicTokens(d.title, orgWords)]),
  );
  // Weights need enough titles to mean something.
  const weights =
    topics.size >= 10 ? topicWeights([...topics.values()]) : undefined;
  const out: CandidateMatch[] = [];
  for (const d of orgDocs) {
    if (sameDocument(tracked, d)) continue;
    const official = officialRelation(tracked, d);
    const correctionTitle =
      d.kind === "corrigendum" &&
      titleSimilarity(tracked.title, d.title) >= 0.85 &&
      sameEditionYear(tracked.title, d.title);
    const isRetraction = d.kind === "retraction" || official.retraction;
    const relation: CandidateMatch["relation"] = isRetraction
      ? "retraction"
      : correctionTitle
        ? "correction"
        : "newer-version";

    if (relation === "newer-version") {
      if (d.relevance !== "guideline" || d.kind === "corrigendum") continue;
      const later = isLater(d.publicationDate, tracked.date);
      if (later === false && !official.value) continue;
    }

    const topic = topicSimilarity(
      tTopic,
      topics.get(d.id) ?? topicTokens(d.title, orgWords),
      weights,
    );
    if (topic < MIN_TOPIC && !official.value && relation === "newer-version")
      continue;
    const features: MatchFeatures = {
      organization: 1,
      topic: Math.round(topic * 100) / 100,
      documentType: KIND_WEIGHT[d.kind],
      title: Math.round(titleSimilarity(tracked.title, d.title) * 100) / 100,
      officialRelationship: official.value || (correctionTitle ? 0.5 : 0),
    };
    const score = calculateMatchScore(features);
    if (score < MIN_CANDIDATE_SCORE && !official.value) continue;

    const reasons: string[] = ["same organization"];
    reasons.push(`topic similarity ${Math.round(topic * 100)}%`);
    reasons.push(`document type: ${d.kind}`);
    if (official.reason) reasons.push(official.reason);
    else if (correctionTitle)
      reasons.push("title is a correction notice of the tracked guideline");
    else reasons.push("no official relationship found; manual review needed");
    const ty = yearOf(tracked.date);
    const dy = yearOf(d.publicationDate);
    if (ty && dy) reasons.push(`published ${dy} (tracked: ${ty})`);
    if (d.kind === "draft")
      reasons.push("draft: does not replace the final version");
    out.push({
      documentId: d.id,
      score,
      features,
      kind: d.kind,
      relation,
      reasons,
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

// ---- status ----

export interface CandidateState {
  match: CandidateMatch;
  status: "pending" | "accepted" | "rejected";
}

/**
 * Tracking status from the candidates and the check result. A failed or
 * incomplete check without candidates is "unknown", never "current".
 */
export function deriveStatus(
  candidates: CandidateState[],
  opts: { checkComplete: boolean; trackedWithdrawn: boolean },
): { status: TrackingStatus; reasons: string[] } {
  const reasons: string[] = [];
  if (opts.trackedWithdrawn) {
    reasons.push("the tracked document is marked as retracted/withdrawn");
    return { status: "withdrawn", reasons };
  }
  const retraction = candidates.find(
    (c) => c.status !== "rejected" && c.match.relation === "retraction",
  );
  if (retraction) {
    reasons.push("a retraction notice was found");
    return { status: "withdrawn", reasons };
  }
  const accepted = candidates.find(
    (c) =>
      c.status === "accepted" &&
      c.match.relation === "newer-version" &&
      c.match.kind === "full-guideline",
  );
  if (accepted) {
    reasons.push("a newer full version was accepted");
    return { status: "superseded", reasons };
  }
  const pending = candidates.filter((c) => c.status === "pending");
  const full = pending.filter(
    (c) =>
      c.match.relation === "newer-version" &&
      (c.match.kind === "full-guideline" || c.match.kind === "unknown"),
  );
  if (full.some((c) => c.match.score >= STRONG_SCORE)) {
    reasons.push("newer version with an official relationship");
    return { status: "update-available", reasons };
  }
  const focused = pending.filter(
    (c) => c.match.kind === "focused-update" && c.match.score >= REVIEW_SCORE,
  );
  if (focused.length) {
    reasons.push("focused update found; the main guideline stays valid");
    return { status: "partial-update", reasons };
  }
  const review = pending.filter((c) => c.match.score >= REVIEW_SCORE);
  if (review.length) {
    reasons.push(
      `${review.length} possible update(s) need review (no official relationship)`,
    );
    return { status: "review-required", reasons };
  }
  if (!opts.checkComplete) {
    reasons.push("the last check was incomplete or failed");
    return { status: "unknown", reasons };
  }
  return { status: "current", reasons };
}
