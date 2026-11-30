/**
 * Types of the deterministic version comparison (AGENTS §12, Phase 8).
 * The comparison reports text differences with their source location. It
 * never states what a change means clinically.
 */

/** One PDF page as extracted (0-based index, printed label if detected). */
export interface PageText {
  index: number;
  /** Printed page label found on the page (e.g. "12", "e34", "xii"). */
  label?: string;
  lines: string[];
  chars: number;
}

export type ExtractionStatus = "ok" | "partial" | "failed";

export interface Extraction {
  pages: PageText[];
  totalPages: number;
  extractedPages: number;
  /** False when page breaks were not available (locations unknown). */
  pageBreaks: boolean;
  /** 1-based PDF pages with (almost) no text: scanned or image pages. */
  emptyPages: number[];
  /** Lines removed as running headers/footers. */
  removedLines: number;
  status: ExtractionStatus;
  warnings: string[];
}

export interface Location {
  /** 1-based PDF page; undefined when page breaks were unavailable. */
  page?: number;
  /** Printed page label, kept separate from the PDF page. */
  label?: string;
}

export type BlockKind = "heading" | "paragraph" | "table" | "recommendation";

export type GradingSystem =
  | "esc" // Class I/IIa/IIb/III + Level A/B/C
  | "acc-aha" // COR 1/2a/2b/3 + LOE A/B-R/B-NR/C-LD/C-EO
  | "grade" // 1A…2D (KDIGO and other GRADE users)
  | "strength" // strong / conditional / weak recommendation
  | "tr-class"; // öneri sınıfı / kanıt düzeyi

export interface Grade {
  system: GradingSystem;
  cls?: string;
  level?: string;
  raw: string;
}

export interface Fact {
  /** Text as written, e.g. "≥140 mmHg". */
  text: string;
  /** Normalized unit, the key facts are compared by. */
  unit: string;
}

export interface Block {
  /** Position in the document (0-based). */
  n: number;
  kind: BlockKind;
  text: string;
  /** Normalized text used for matching. */
  norm: string;
  loc: Location;
  /** Nearest heading above (as written). */
  section?: string;
  grade?: Grade;
  facts: Fact[];
}

export interface DocRef {
  libraryId: number;
  itemKey: string;
  attachmentKey: string;
  title: string;
  date?: string;
  /** MD5 of the PDF file (Zotero attachment hash). */
  md5?: string;
  /** Guideline version id (ZGT), when known. */
  versionId?: string;
  organizationIds?: string[];
}

export interface DocText {
  ref: DocRef;
  extraction: Extraction;
  blocks: Block[];
}

export type WordOp = { op: "eq" | "del" | "ins"; text: string };

export interface BlockRef {
  n: number;
  kind: BlockKind;
  text: string;
  loc: Location;
  section?: string;
  grade?: Grade;
}

export interface FactChange {
  unit: string;
  a: string[];
  b: string[];
}

export interface GradeChange {
  a?: Grade;
  b?: Grade;
  /** False when the systems differ: never treated as equivalent. */
  comparable: boolean;
}

/**
 * "only-a" / "only-b": no match found in the other version. Not matched
 * does not mean removed or new; the text may have moved or been reworded.
 */
export type ChangeKind = "changed" | "only-a" | "only-b";

export interface Change {
  /** Stable id (same PDFs give the same ids), used for review marks. */
  id: string;
  kind: ChangeKind;
  /** Kind of the block (recommendation if either side is one). */
  blockKind: BlockKind;
  a?: BlockRef;
  b?: BlockRef;
  similarity?: number;
  words?: WordOp[];
  facts: FactChange[];
  grade?: GradeChange;
}

export interface ComparisonCounts {
  blocksA: number;
  blocksB: number;
  unchanged: number;
  changed: number;
  onlyA: number;
  onlyB: number;
  recommendationsA: number;
  recommendationsB: number;
  recommendationsChanged: number;
  recommendationsOnlyA: number;
  recommendationsOnlyB: number;
  gradeChanges: number;
  factChanges: number;
}

export interface ComparisonResult {
  /** `${md5 or key of A}:${md5 or key of B}`. */
  id: string;
  createdAt: string;
  a: { ref: DocRef; extraction: Omit<Extraction, "pages"> };
  b: { ref: DocRef; extraction: Omit<Extraction, "pages"> };
  /** Grades are compared only within one organization and one system. */
  gradingComparable: boolean;
  sections: { matched: number; onlyA: string[]; onlyB: string[] };
  changes: Change[];
  counts: ComparisonCounts;
  warnings: string[];
}

export type ReviewStatus = "not-reviewed" | "in-review" | "reviewed";

/** Stored per comparison (schema 6): no PDF text, only review state. */
export interface ComparisonRecord {
  id: string;
  a: DocRef;
  b: DocRef;
  createdAt: string;
  updatedAt: string;
  reviewStatus: ReviewStatus;
  note?: string;
  /** Change ids marked as reviewed. */
  reviewed: string[];
  counts?: ComparisonCounts;
}
