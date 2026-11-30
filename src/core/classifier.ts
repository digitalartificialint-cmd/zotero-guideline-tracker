/**
 * Heuristic classification of a discovered record. Output is a hint for the
 * user, not proof: anything uncertain stays "related" / "unknown".
 */
import type {
  DocumentRelevance,
  GuidelineKind,
  PublicationStatus,
} from "./models.ts";

export interface Classification {
  relevance: DocumentRelevance;
  kind: GuidelineKind;
  publicationStatus: PublicationStatus;
  reasons: string[];
}

const CORRECTION_PREFIX =
  /^(correction|corrigendum|erratum|errata)( to| for)?\s*[:.\-–]?\s*/i;

/** Publication types for records that discuss, not issue, a guideline. */
const NON_GUIDELINE_PUBTYPES = new Set([
  "Comment",
  "Letter",
  "Editorial",
  "News",
  "Newspaper Article",
  "Interview",
  "Biography",
]);

/**
 * Evidence-review types. PubMed tags many guidelines with these as well, so
 * they only exclude a record that is not also tagged as a guideline.
 */
const REVIEW_PUBTYPES = new Set(["Systematic Review", "Meta-Analysis"]);

/** Title starts that indicate a paper about a guideline. */
const EXCLUDED_START =
  /^(\[|["'“‘]|re:|reply|response|author response|reader response|in reply|correspondence|comment|highlights|clinical guideline highlights|know your guidelines|overview of|evolution of|from |the (diagnostic accuracy|impact|role|evolution|\d+ commandments|'\d+ commandments')|(the )?(diagnostic accuracy|validation|adherence|impact|performance|evaluating|evaluation of the|implementation|real-world|analysis|comparison|comparative|survey|cost|trends|awareness|knowledge|quality indicators|development and validation|learning points|lessons|how to|what|why|is |are |do |does |should |updating|calling attention|persistent|reassessing|dosing|guiding principles|ai-supported|potential issues|industry payments|technology-supported|a clinical reading on|clinical reading|access to|applicability|application of|appraisal|improving|enhancing|prospective|retrospective|pathological|clinicians'|levels of|using wisely|alternative treatments|managing))/i;

/** Title fragments that indicate derivative or non-guideline material. */
const EXCLUDED_ANYWHERE =
  /(systematic review|meta-analys|commentary|a primer on|highlights for|: highlights|at-a-glance|visual guideline|patient guideline summary|retraction note|guideline communication|author response|reader response|reply to|correspondence on|10 commandments|ten commandments|an appraisal of|appraisal of clinical practice guideline|according to|compared (to|with) [^:]*guidelines?|following the \d{4}|validation of the|: what do the|review of the \d{4}|survey|compliance with|economic burden|cost analysis|a retrospective|insights from|practice patterns|multi-?cent(er|re) (study|cross)|cross-sectional)/i;

export function stripCorrectionPrefix(title: string): {
  base: string;
  isCorrection: boolean;
} {
  const m = CORRECTION_PREFIX.exec(title);
  if (!m) return { base: title, isCorrection: false };
  const base = title
    .slice(m[0].length)
    .replace(/^["'“‘]+|["'”’.]+$/g, "")
    .trim();
  return { base, isCorrection: true };
}

export function classifyDocument(
  title: string,
  pubTypes: string[],
  titlePattern: RegExp,
): Classification {
  const reasons: string[] = [];
  const types = new Set(pubTypes);
  const { base, isCorrection } = stripCorrectionPrefix(title.trim());
  const correction = isCorrection || types.has("Published Erratum");
  const retractionNotice = types.has("Retraction of Publication");
  const retracted = types.has("Retracted Publication");

  const guidelinePubType =
    types.has("Practice Guideline") || types.has("Guideline");
  let relevance: DocumentRelevance = "related";
  const nonGuidelineType = pubTypes.find(
    (t) =>
      NON_GUIDELINE_PUBTYPES.has(t) ||
      (!guidelinePubType && REVIEW_PUBTYPES.has(t)),
  );
  if (nonGuidelineType) {
    reasons.push(`publication type: ${nonGuidelineType}`);
  } else if (EXCLUDED_START.test(base) || EXCLUDED_ANYWHERE.test(base)) {
    reasons.push("title describes a paper about a guideline");
  } else if (!titlePattern.test(base)) {
    reasons.push("title does not match the organization's guideline pattern");
  } else {
    relevance = "guideline";
    reasons.push("title matches the organization's guideline pattern");
  }

  if (guidelinePubType) reasons.push("PubMed publication type: guideline");

  let kind: GuidelineKind = "unknown";
  if (correction) kind = "corrigendum";
  else if (retractionNotice) kind = "retraction";
  else if (/focused update/i.test(base)) kind = "focused-update";
  else if (/executive summary/i.test(base)) kind = "executive-summary";
  else if (/\b(draft|public consultation|for public comment)\b/i.test(base))
    kind = "draft";
  else if (/summary of revisions|supplementary|appendix/i.test(base))
    kind = "supplement";
  else if (
    /\b(consensus|position (paper|statement)|scientific statement|expert panel|points to consider)\b/i.test(
      base,
    )
  )
    kind = "consensus";
  else if (
    relevance === "guideline" &&
    (guidelinePubType ||
      /guideline|guidance|recommendations|standards of (medical )?care|practice parameters?|clinical report/i.test(
        base,
      ))
  )
    kind = "full-guideline";

  let publicationStatus: PublicationStatus = "unknown";
  if (retracted) {
    publicationStatus = "withdrawn";
    reasons.push("PubMed marks this record as retracted");
  } else if (kind === "draft") publicationStatus = "draft";
  else if (relevance === "guideline") publicationStatus = "final";

  return { relevance, kind, publicationStatus, reasons };
}

/**
 * Classification of a document found on an organization's own website. The
 * organization is known, so the title only decides guideline vs. related
 * and the kind. Turkish and English wording are both recognised.
 */
export function classifySiteDocument(
  title: string,
  guidelinePattern: RegExp,
): Classification {
  const reasons: string[] = [];
  // Turkish lower case, so that "KILAVUZU" and "TEDAVİ" match too.
  const t = title.trim().toLocaleLowerCase("tr");
  let relevance: DocumentRelevance = "related";
  if (guidelinePattern.test(t) || guidelinePattern.test(title)) {
    relevance = "guideline";
    reasons.push("listed on the organization's guideline page");
  } else {
    reasons.push("listed on the organization's page; title is not a guideline");
  }

  let kind: GuidelineKind = "unknown";
  if (/\b(corrigendum|erratum)\b|düzeltme/i.test(t)) kind = "corrigendum";
  else if (/\b(draft|taslak)\b|taslağı|görüşe açık/i.test(t)) kind = "draft";
  else if (/focused update|güncelleme/i.test(t)) kind = "focused-update";
  else if (/executive summary|pocket guide|cep (kitab|rehber)|özet/i.test(t))
    kind = "executive-summary";
  else if (/summary of changes|key changes|tracked changes|değişiklik/i.test(t))
    kind = "supplement";
  else if (
    /\b(consensus|position (paper|statement))\b|uzlaşı|uzlasi|konsensus|görüş(ü|leri)?\b/i.test(
      t,
    )
  )
    kind = "consensus";
  else if (relevance === "guideline") kind = "full-guideline";

  const publicationStatus: PublicationStatus =
    kind === "draft"
      ? "draft"
      : relevance === "guideline"
        ? "final"
        : "unknown";
  return { relevance, kind, publicationStatus, reasons };
}
