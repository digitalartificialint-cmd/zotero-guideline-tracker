/**
 * Markdown and JSON export of a comparison (AGENTS §12 step 9), with the
 * user's review state. Pure: labels are passed in (English and Turkish
 * sets below).
 */
import type {
  Change,
  ComparisonRecord,
  ComparisonResult,
  Grade,
  Location,
} from "./types.ts";

export interface ReportLabels {
  title: string;
  disclaimer: string;
  older: string;
  newer: string;
  pages: string;
  md5: string;
  extraction: string;
  extractionStatus: Record<string, string>;
  warnings: Record<string, string>;
  emptyPages: string;
  summary: string;
  counts: Record<string, string>;
  review: string;
  reviewStatus: Record<string, string>;
  note: string;
  reviewedMark: string;
  sectionsTitle: string;
  sectionsOnlyA: string;
  sectionsOnlyB: string;
  notableTitle: string;
  recOnlyB: string;
  recOnlyA: string;
  changedTitle: string;
  onlyBTitle: string;
  onlyATitle: string;
  pdfPage: string;
  printedPage: string;
  noPage: string;
  grade: string;
  gradeNotComparable: string;
  numbers: string;
  similarity: string;
  none: string;
}

export const LABELS_EN: ReportLabels = {
  title: "Guideline version comparison",
  disclaimer:
    "Automatic text comparison. It shows where the wording differs; it does not interpret the clinical meaning. Not matched does not mean removed or new. Check every item against the source PDF.",
  older: "Older version (A)",
  newer: "Newer version (B)",
  pages: "pages",
  md5: "MD5",
  extraction: "Text extraction",
  extractionStatus: {
    ok: "complete",
    partial: "partial",
    failed: "failed",
  },
  warnings: {
    "no-text": "no text layer (scanned PDF?)",
    "empty-pages": "pages without text",
    truncated: "not all pages extracted",
    "no-page-breaks": "page breaks unavailable; locations unknown",
    "grading-not-comparable":
      "Grades are shown but not compared: different organizations or grading systems are never treated as equivalent.",
    "extraction-a": "Text extraction of A was incomplete.",
    "extraction-b": "Text extraction of B was incomplete.",
  },
  emptyPages: "pages without text",
  summary: "Summary",
  counts: {
    unchanged: "unchanged blocks",
    changed: "changed blocks",
    onlyA: "only in A (not matched)",
    onlyB: "only in B (not matched)",
    recommendationsA: "recommendations in A",
    recommendationsB: "recommendations in B",
    recommendationsChanged: "recommendations changed",
    recommendationsOnlyA: "recommendations only in A",
    recommendationsOnlyB: "recommendations only in B",
    gradeChanges: "grade differences",
    factChanges: "number/unit differences",
  },
  review: "Review",
  reviewStatus: {
    "not-reviewed": "not reviewed",
    "in-review": "in review",
    reviewed: "reviewed",
  },
  note: "Note",
  reviewedMark: "reviewed",
  sectionsTitle: "Sections",
  sectionsOnlyA: "Headings only in A",
  sectionsOnlyB: "Headings only in B",
  notableTitle: "Grades and numbers",
  recOnlyB: "Recommendations only in B (not matched)",
  recOnlyA: "Recommendations only in A (not matched)",
  changedTitle: "Changed text",
  onlyBTitle: "Text only in B (not matched)",
  onlyATitle: "Text only in A (not matched)",
  pdfPage: "PDF p.",
  printedPage: "printed p.",
  noPage: "page unknown",
  grade: "Grade",
  gradeNotComparable: "not comparable",
  numbers: "Numbers",
  similarity: "similarity",
  none: "none",
};

export const LABELS_TR: ReportLabels = {
  title: "Kılavuz sürüm karşılaştırması",
  disclaimer:
    "Otomatik metin karşılaştırması. Yalnızca ifadenin nerede farklı olduğunu gösterir; klinik anlamını yorumlamaz. Eşleşmemiş olması kaldırıldığı veya yeni olduğu anlamına gelmez. Her maddeyi kaynak PDF'te kontrol edin.",
  older: "Eski sürüm (A)",
  newer: "Yeni sürüm (B)",
  pages: "sayfa",
  md5: "MD5",
  extraction: "Metin çıkarımı",
  extractionStatus: { ok: "tam", partial: "kısmi", failed: "başarısız" },
  warnings: {
    "no-text": "metin katmanı yok (taranmış PDF?)",
    "empty-pages": "metinsiz sayfalar var",
    truncated: "tüm sayfalar çıkarılamadı",
    "no-page-breaks": "sayfa sınırları alınamadı; konumlar bilinmiyor",
    "grading-not-comparable":
      "Öneri dereceleri gösterilir ama karşılaştırılmaz: farklı kuruluşların veya sistemlerin dereceleri eşdeğer sayılmaz.",
    "extraction-a": "A'nın metin çıkarımı eksik.",
    "extraction-b": "B'nin metin çıkarımı eksik.",
  },
  emptyPages: "metinsiz sayfalar",
  summary: "Özet",
  counts: {
    unchanged: "değişmeyen blok",
    changed: "değişen blok",
    onlyA: "yalnızca A'da (eşleşmedi)",
    onlyB: "yalnızca B'de (eşleşmedi)",
    recommendationsA: "A'daki öneri",
    recommendationsB: "B'deki öneri",
    recommendationsChanged: "değişen öneri",
    recommendationsOnlyA: "yalnızca A'daki öneri",
    recommendationsOnlyB: "yalnızca B'deki öneri",
    gradeChanges: "derece farkı",
    factChanges: "sayı/birim farkı",
  },
  review: "İnceleme",
  reviewStatus: {
    "not-reviewed": "incelenmedi",
    "in-review": "inceleniyor",
    reviewed: "incelendi",
  },
  note: "Not",
  reviewedMark: "incelendi",
  sectionsTitle: "Bölümler",
  sectionsOnlyA: "Yalnızca A'daki başlıklar",
  sectionsOnlyB: "Yalnızca B'deki başlıklar",
  notableTitle: "Dereceler ve sayılar",
  recOnlyB: "Yalnızca B'deki öneriler (eşleşmedi)",
  recOnlyA: "Yalnızca A'daki öneriler (eşleşmedi)",
  changedTitle: "Değişen metin",
  onlyBTitle: "Yalnızca B'deki metin (eşleşmedi)",
  onlyATitle: "Yalnızca A'daki metin (eşleşmedi)",
  pdfPage: "PDF s.",
  printedPage: "basılı s.",
  noPage: "sayfa bilinmiyor",
  grade: "Derece",
  gradeNotComparable: "karşılaştırılamaz",
  numbers: "Sayılar",
  similarity: "benzerlik",
  none: "yok",
};

export function formatLocation(loc: Location, L: ReportLabels): string {
  if (loc.page === undefined) return L.noPage;
  return loc.label && loc.label !== String(loc.page)
    ? `${L.pdfPage} ${loc.page} (${L.printedPage} ${loc.label})`
    : `${L.pdfPage} ${loc.page}`;
}

export function formatGrade(g?: Grade): string {
  if (!g) return "—";
  const parts = [g.cls, g.level].filter(Boolean).join(" / ");
  return `${parts || g.raw} [${g.system}]`;
}

/** Escape Markdown control characters in PDF text. */
function md(s: string): string {
  return s.replace(/([\\`*_[\]<>|#])/g, "\\$1");
}

function wordsMarkdown(c: Change): string {
  if (!c.words) return "";
  return c.words
    .map((w) =>
      w.op === "eq"
        ? md(w.text)
        : w.op === "del"
          ? `~~${md(w.text.trim())}~~ `
          : `**${md(w.text.trim())}** `,
    )
    .join("");
}

function where(c: Change, L: ReportLabels): string {
  const parts: string[] = [];
  if (c.a) parts.push(`A: ${formatLocation(c.a.loc, L)}`);
  if (c.b) parts.push(`B: ${formatLocation(c.b.loc, L)}`);
  const section = c.b?.section ?? c.a?.section;
  return `${parts.join(" → ")}${section ? ` · ${md(section)}` : ""}`;
}

function changeMarkdown(
  c: Change,
  L: ReportLabels,
  reviewed: Set<string>,
): string[] {
  const out = [
    `- ${reviewed.has(c.id) ? `✓ (${L.reviewedMark}) ` : ""}${where(c, L)} \`${c.id}\``,
  ];
  if (c.kind === "changed") {
    out.push(`  - ${L.similarity}: ${c.similarity}`);
    if (c.grade)
      out.push(
        `  - ${L.grade}: ${formatGrade(c.grade.a)} → ${formatGrade(c.grade.b)}${c.grade.comparable ? "" : ` (${L.gradeNotComparable})`}`,
      );
    for (const f of c.facts)
      out.push(
        `  - ${L.numbers} [${f.unit}]: ${f.a.map(md).join(", ") || L.none} → ${f.b.map(md).join(", ") || L.none}`,
      );
    out.push(
      c.words
        ? `  > ${wordsMarkdown(c)}`
        : `  > A: ${md(c.a!.text)}\n  >\n  > B: ${md(c.b!.text)}`,
    );
  } else {
    const r = c.a ?? c.b!;
    if (r.grade) out.push(`  - ${L.grade}: ${formatGrade(r.grade)}`);
    out.push(`  > ${md(r.text)}`);
  }
  return out;
}

export function toMarkdown(
  r: ComparisonResult,
  record: ComparisonRecord | undefined,
  L: ReportLabels,
): string {
  const reviewed = new Set(record?.reviewed ?? []);
  const lines: string[] = [`# ${L.title}`, "", `> ${L.disclaimer}`, ""];
  for (const [label, side] of [
    [L.older, r.a],
    [L.newer, r.b],
  ] as const) {
    const e = side.extraction;
    lines.push(
      `**${label}:** ${md(side.ref.title)}${side.ref.date ? ` (${side.ref.date})` : ""}`,
      `- ${e.totalPages} ${L.pages}; ${L.extraction}: ${L.extractionStatus[e.status]}${e.warnings.length ? ` — ${e.warnings.map((w) => L.warnings[w] ?? w).join("; ")}` : ""}`,
    );
    if (e.emptyPages.length)
      lines.push(`- ${L.emptyPages}: ${e.emptyPages.join(", ")}`);
    if (side.ref.md5) lines.push(`- ${L.md5}: \`${side.ref.md5}\``);
    lines.push("");
  }
  for (const w of r.warnings)
    if (w === "grading-not-comparable") lines.push(`> ${L.warnings[w]}`, "");

  lines.push(`## ${L.summary}`, "");
  for (const [k, v] of Object.entries(r.counts))
    if (L.counts[k]) lines.push(`- ${L.counts[k]}: ${v}`);
  lines.push("");
  if (record) {
    lines.push(
      `## ${L.review}`,
      "",
      `- ${L.reviewStatus[record.reviewStatus]} (${record.reviewed.length}/${r.changes.length})`,
    );
    if (record.note) lines.push(`- ${L.note}: ${md(record.note)}`);
    lines.push("");
  }

  if (r.sections.onlyA.length || r.sections.onlyB.length) {
    lines.push(`## ${L.sectionsTitle}`, "");
    if (r.sections.onlyB.length)
      lines.push(
        `**${L.sectionsOnlyB}:**`,
        ...r.sections.onlyB.map((s) => `- ${md(s)}`),
        "",
      );
    if (r.sections.onlyA.length)
      lines.push(
        `**${L.sectionsOnlyA}:**`,
        ...r.sections.onlyA.map((s) => `- ${md(s)}`),
        "",
      );
  }

  const groups: Array<[string, Change[]]> = [
    [
      L.notableTitle,
      r.changes.filter(
        (c) => c.kind === "changed" && (c.grade || c.facts.length),
      ),
    ],
    [
      L.recOnlyB,
      r.changes.filter(
        (c) => c.kind === "only-b" && c.blockKind === "recommendation",
      ),
    ],
    [
      L.recOnlyA,
      r.changes.filter(
        (c) => c.kind === "only-a" && c.blockKind === "recommendation",
      ),
    ],
    [
      L.changedTitle,
      r.changes.filter(
        (c) => c.kind === "changed" && !c.grade && !c.facts.length,
      ),
    ],
    [
      L.onlyBTitle,
      r.changes.filter(
        (c) => c.kind === "only-b" && c.blockKind !== "recommendation",
      ),
    ],
    [
      L.onlyATitle,
      r.changes.filter(
        (c) => c.kind === "only-a" && c.blockKind !== "recommendation",
      ),
    ],
  ];
  for (const [title, list] of groups) {
    if (!list.length) continue;
    lines.push(`## ${title} (${list.length})`, "");
    for (const c of list) lines.push(...changeMarkdown(c, L, reviewed));
    lines.push("");
  }
  return lines.join("\n");
}

/** JSON export: the full result plus the review state. */
export function toJson(
  r: ComparisonResult,
  record: ComparisonRecord | undefined,
): string {
  return JSON.stringify(
    {
      format: "zgt-comparison",
      formatVersion: 1,
      note: LABELS_EN.disclaimer,
      ...r,
      review: record
        ? {
            status: record.reviewStatus,
            note: record.note,
            reviewed: record.reviewed,
            updatedAt: record.updatedAt,
          }
        : undefined,
    },
    null,
    2,
  );
}
