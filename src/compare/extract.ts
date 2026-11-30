/**
 * Page-aware text and segmentation for version comparison (AGENTS §12,
 * steps 2–3). Input is Zotero's PDF full text: pages separated by "\f",
 * paragraphs by "\n". Pure functions, no Zotero code.
 */
import type {
  Block,
  BlockKind,
  Extraction,
  Fact,
  Grade,
  Location,
  PageText,
} from "./types.ts";

/** A page with fewer characters is reported as empty (scanned/image). */
export const EMPTY_PAGE_CHARS = 30;

const PAGE_LABEL =
  /^(?:page\s+|sayfa\s+|s\.\s*)?((?:e|S)?\d{1,4}|[ivxlcdm]{1,7})(?:\s+of\s+\d+)?$/i;

function pageLabel(lines: string[]): { label?: string; drop?: number } {
  const candidates: Array<[number, string]> = [];
  if (lines.length) candidates.push([lines.length - 1, lines.at(-1)!]);
  if (lines.length > 1) candidates.push([0, lines[0]]);
  for (const [i, l] of candidates) {
    const m = PAGE_LABEL.exec(l.trim());
    if (m) return { label: m[1], drop: i };
  }
  return {};
}

/** Page number at the start or end of a running header (not a year). */
function headerNumber(line: string): string | undefined {
  const m = /^(e?\d{1,4})\s|\s(e?\d{1,4})$/.exec(line.trim());
  const n = m?.[1] ?? m?.[2];
  return n && !/^(19|20)\d\d$/.test(n) ? n : undefined;
}

/**
 * Shape of a line for header/footer detection: a number at the start or
 * end (the page number) is ignored, numbers inside the line are kept, so
 * body lines that differ only in their numbers are not taken for headers.
 */
function lineShape(l: string): string {
  return l
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^e?\d{1,4}\b/, "#")
    .replace(/\be?\d{1,4}$/, "#");
}

/**
 * Split Zotero full text into pages, drop running headers/footers (a line
 * shape on at least 30 % of pages, at least 3) and read printed page labels.
 */
export function pagesFromFulltext(
  text: string,
  totalPages: number,
  extractedPages = totalPages,
): Extraction {
  const raw = text.split("\f");
  const pageBreaks = raw.length > 1 || totalPages <= 1;
  let pages: PageText[] = raw.map((p, index) => {
    const lines = p
      .split("\n")
      .map((l) => l.replace(/\s+/g, " ").trim())
      .filter(Boolean);
    const { label, drop } = pageLabel(lines);
    if (drop !== undefined) lines.splice(drop, 1);
    return { index, label, lines, chars: 0 };
  });

  // Running headers and footers.
  const shapeCount = new Map<string, number>();
  for (const p of pages) {
    const seen = new Set<string>();
    for (const l of [...p.lines.slice(0, 3), ...p.lines.slice(-3)]) {
      if (l.length > 150) continue;
      const s = lineShape(l);
      if (!seen.has(s)) {
        seen.add(s);
        shapeCount.set(s, (shapeCount.get(s) ?? 0) + 1);
      }
    }
  }
  const limit = Math.max(3, Math.ceil(pages.length * 0.3));
  const running = new Set(
    [...shapeCount].filter(([, n]) => n >= limit).map(([s]) => s),
  );
  let removedLines = 0;
  pages = pages.map((p) => {
    let label = p.label;
    const keep = p.lines.filter((l, i) => {
      const edge = i < 3 || i >= p.lines.length - 3;
      const drop = edge && l.length <= 150 && running.has(lineShape(l));
      if (drop) {
        removedLines++;
        // "HAUGEN ET AL. 12" / "12 ESC Guidelines": the page number.
        label ??= headerNumber(l);
      }
      return !drop;
    });
    return {
      ...p,
      ...(label ? { label } : {}),
      lines: keep,
      chars: keep.reduce((n, l) => n + l.replace(/\s/g, "").length, 0),
    };
  });

  const emptyPages = pages
    .filter((p) => p.chars < EMPTY_PAGE_CHARS)
    .map((p) => p.index + 1);
  const textChars = pages.reduce((n, p) => n + p.chars, 0);
  const warnings: string[] = [];
  let status: Extraction["status"] = "ok";
  if (textChars < 200 || emptyPages.length > pages.length * 0.8) {
    status = "failed";
    warnings.push("no-text");
  } else {
    if (emptyPages.length) {
      status = "partial";
      warnings.push("empty-pages");
    }
    if (extractedPages < totalPages) {
      status = "partial";
      warnings.push("truncated");
    }
    if (!pageBreaks) {
      status = "partial";
      warnings.push("no-page-breaks");
    }
  }
  return {
    pages,
    totalPages,
    extractedPages,
    pageBreaks,
    emptyPages,
    removedLines,
    status,
    warnings,
  };
}

// ---- normalization ----

/** Text used for matching: case, spacing, quotes, dashes and hyphens. */
export function normalizeText(s: string): string {
  return s
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/[“”„«»]/g, '"')
    .replace(/[‘’‚]/g, "'")
    .replace(/(\w)- (\w)/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
}

const STOP = new Set(
  "the of and in to a an or for with be is are on by as at from that this was were which not no it its than ve ile bir bu da de için olan veya".split(
    " ",
  ),
);

/** Content words for similarity (numbers kept). */
export function tokens(s: string): string[] {
  return (normalizeText(s).match(/[\p{L}\p{N}]+(?:[.,]\d+)?/gu) ?? []).filter(
    (t) => !STOP.has(t),
  );
}

/** Dice coefficient on token sets. */
export function similarity(a: string, b: string): number {
  const A = new Set(tokens(a));
  const B = new Set(tokens(b));
  if (!A.size && !B.size) return 1;
  let common = 0;
  for (const t of A) if (B.has(t)) common++;
  return (2 * common) / (A.size + B.size);
}

// ---- grades ----

const GRADE_PATTERNS: Array<{
  system: Grade["system"];
  re: RegExp;
  cls: number;
  level?: number;
}> = [
  {
    system: "acc-aha",
    re: /\bCOR[:\s]*(1|2a|2b|3)\b[^]*?\bLOE[:\s]*(A|B-R|B-NR|C-LD|C-EO)\b/i,
    cls: 1,
    level: 2,
  },
  {
    system: "esc",
    re: /\bclass\s+(I|IIa|IIb|III)\b[^.]{0,40}?\blevel(?:\s+of\s+evidence)?\s+([ABC])\b/i,
    cls: 1,
    level: 2,
  },
  // Recommendation tables: "... is recommended. I A" (class, level last).
  {
    system: "esc",
    re: /(?:^|[\s.;:])(I|IIa|IIb|III)\s+([ABC])\s*$/,
    cls: 1,
    level: 2,
  },
  {
    system: "grade",
    re: /\((1|2)\s?([A-D])\)/,
    cls: 1,
    level: 2,
  },
  { system: "grade", re: /\b(Not Graded|ungraded)\b/i, cls: 1 },
  {
    system: "tr-class",
    re: /öneri\s+(?:sınıfı|düzeyi)\s*:?\s*(I{1,3}[ab]?)\b[^]*?kanıt\s+düzeyi\s*:?\s*([ABC])\b/i,
    cls: 1,
    level: 2,
  },
  {
    system: "strength",
    re: /\b(strong|conditional|weak|good practice)\s+(?:recommendation|statement)\b(?:[^.]{0,40}?\b(high|moderate|low|very low)[- ](?:quality|certainty))?/i,
    cls: 1,
    level: 2,
  },
  {
    system: "strength",
    re: /(?<!\p{L})(güçlü|zayıf|koşullu)\s+öneri(?!\p{L})/iu,
    cls: 1,
  },
];

export function detectGrade(text: string): Grade | undefined {
  for (const p of GRADE_PATTERNS) {
    const m = p.re.exec(text);
    if (!m) continue;
    const cls = m[p.cls];
    const level = p.level ? m[p.level] : undefined;
    return {
      system: p.system,
      cls: cls ? normalizeGradePart(cls) : undefined,
      level: level
        ? level.length <= 4
          ? level.toUpperCase()
          : level.toLowerCase()
        : undefined,
      raw: m[0].trim(),
    };
  }
  return undefined;
}

function normalizeGradePart(s: string): string {
  if (/^(I|II|III)[ab]?$/i.test(s))
    return s
      .replace(/^[iI]+/, (r) => r.toUpperCase())
      .replace(/[AB]$/, (c) => c.toLowerCase());
  return s.toLowerCase();
}

const REC_VERBS =
  /\b(?:is|are)\s+(?:not\s+)?recommended\b|\bshould\s+(?:not\s+)?(?:be\s+)?(?:considered|used|given|performed|offered|treated|started|initiated|avoided|measured|screened|referred)\b|\bwe\s+(?:recommend|suggest)\b|\bmay\s+be\s+considered\b/i;
// JS \b is ASCII-only, so Turkish words need Unicode look-arounds.
const REC_VERBS_TR =
  /(?<!\p{L})(?:önerilir|önerilmez|önerilmektedir|önerilmemektedir|düşünülmelidir|kullanılmalıdır|kullanılmamalıdır|yapılmalıdır|uygulanmalıdır)(?!\p{L})/iu;

// ---- numeric facts ----

const UNIT =
  "mL\\/min\\/1[.,]73\\s?m(?:2|²)|ml\\/min|mmHg|mg\\/dL|mmol\\/L|mmol\\/mol|µmol\\/L|μmol\\/L|umol\\/L|mg\\/kg|mg\\/g|g\\/dL|g\\/L|mEq\\/L|ng\\/mL|ng\\/L|pg\\/mL|U\\/L|IU|kg\\/m(?:2|²)|bpm|beats\\/min|mcg|µg|μg|mg|kg|g|mL|ml|L|%|hours?|h|days?|weeks?|months?|years?|yrs?|min|saat|gün|hafta|ay|yıl|yaş";
const FACT_RE = new RegExp(
  `(?:[<>≤≥]=?\\s*|(?:up to|at least|more than|less than|over|under)\\s+)?\\d+(?:[.,]\\d+)?(?:\\s*(?:–|-|to|\\/)\\s*\\d+(?:[.,]\\d+)?)?\\s?(?:${UNIT})(?![\\p{L}])`,
  "giu",
);

function unitOf(fact: string): string {
  const m = new RegExp(`(?:${UNIT})$`, "iu").exec(fact.trim());
  const u = (m?.[0] ?? "").toLowerCase().replace(/\s/g, "");
  return u
    .replace(/μ|µ/g, "u")
    .replace(/²/g, "2")
    .replace(/^(hours?|h)$/, "h")
    .replace(/^days?$/, "day")
    .replace(/^weeks?$/, "week")
    .replace(/^months?$/, "month")
    .replace(/^(years?|yrs?)$/, "year");
}

export function extractFacts(text: string): Fact[] {
  const out: Fact[] = [];
  for (const m of text.matchAll(FACT_RE)) {
    const t = m[0].replace(/\s+/g, " ").trim();
    out.push({ text: t, unit: unitOf(t) });
  }
  return out;
}

// ---- segmentation ----

const NUMBERED_HEADING = /^(\d{1,2}(?:\.\d{1,2}){0,4})\.?\s+(\p{Lu}.*)$/u;
const CAPTION = /^(?:table|tablo|figure|şekil)\s+\d+/i;

function wordCount(s: string): number {
  return s.split(/\s+/).filter(Boolean).length;
}

export function classify(text: string): { kind: BlockKind; grade?: Grade } {
  const grade = detectGrade(text);
  if (grade) return { kind: "recommendation", grade };
  if ((REC_VERBS.test(text) || REC_VERBS_TR.test(text)) && wordCount(text) >= 3)
    return { kind: "recommendation" };
  if (CAPTION.test(text)) return { kind: "table" };
  const words = wordCount(text);
  const endsSentence = /[.;:,]$/.test(text);
  if (!endsSentence && text.length <= 120) {
    if (NUMBERED_HEADING.test(text) && words <= 14) return { kind: "heading" };
    const letters = text.replace(/[^\p{L}]/gu, "");
    if (
      letters.length >= 4 &&
      letters === letters.toLocaleUpperCase("tr") &&
      words <= 12
    )
      return { kind: "heading" };
  }
  const digits = (text.match(/\d/g) ?? []).length;
  if (text.length < 220 && digits / Math.max(text.length, 1) > 0.25)
    return { kind: "table" };
  return { kind: "paragraph" };
}

/** Text continues on the next page (no sentence end, next starts lower case). */
function continues(prev: string, next: string): boolean {
  return !/[.!?:;)\]]$/.test(prev) && /^[\p{Ll}(]/u.test(next);
}

/**
 * Blocks with location and section. Paragraphs cut by a page break are
 * joined (location = first page). Very short fragments without numbers
 * (figure labels, stray words) are left out.
 */
export function toBlocks(ex: Extraction): Block[] {
  type Raw = { text: string; loc: Location };
  const raw: Raw[] = [];
  for (const p of ex.pages) {
    const loc: Location = ex.pageBreaks
      ? { page: p.index + 1, ...(p.label ? { label: p.label } : {}) }
      : {};
    p.lines.forEach((line, i) => {
      const last = raw.at(-1);
      if (i === 0 && last && continues(last.text, line))
        last.text = `${last.text} ${line}`;
      else raw.push({ text: line, loc });
    });
  }
  const blocks: Block[] = [];
  let section: string | undefined;
  for (const r of raw) {
    const text = r.text.replace(/(\p{L})- (\p{Ll})/gu, "$1$2");
    const { kind, grade } = classify(text);
    const facts = extractFacts(text);
    if (
      kind !== "heading" &&
      kind !== "recommendation" &&
      wordCount(text) < 4 &&
      !facts.length
    )
      continue;
    if (kind === "heading") section = text;
    blocks.push({
      n: blocks.length,
      kind,
      text,
      norm: normalizeText(text),
      loc: r.loc,
      ...(kind !== "heading" && section ? { section } : {}),
      ...(grade ? { grade } : {}),
      facts,
    });
  }
  return blocks;
}

/** Heading text without its number, for matching sections. */
export function sectionKey(heading: string): string {
  const m = NUMBERED_HEADING.exec(heading.trim());
  return normalizeText(m ? m[2] : heading).replace(/[^\p{L}\p{N} ]/gu, "");
}
