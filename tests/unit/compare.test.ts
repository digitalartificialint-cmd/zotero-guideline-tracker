import { test } from "node:test";
import assert from "node:assert/strict";
import {
  classify,
  detectGrade,
  extractFacts,
  pagesFromFulltext,
  sectionKey,
  similarity,
  toBlocks,
} from "../../src/compare/extract.ts";
import {
  alignEqual,
  compareDocuments,
  hash,
  wordDiff,
} from "../../src/compare/diff.ts";
import {
  LABELS_EN,
  LABELS_TR,
  formatLocation,
  toJson,
  toMarkdown,
} from "../../src/compare/report.ts";
import type { DocRef, DocText } from "../../src/compare/types.ts";

// Synthetic guideline pages written for ZGT tests (not real guideline text).
const HEADER = "2030 Example Society Guidelines on Imaginary Disease";
function page(n: number, body: string[]): string {
  return [HEADER, ...body, String(n + 10)].join("\n") + "\n\n";
}

const OLD = [
  page(1, [
    "1. Introduction",
    "This document summarises evidence on imaginary disease in adults and was written by a task force of the society.",
    "2. Diagnosis",
    "Screening with blood pressure measurement is recommended in all adults over 40 years. I C",
    "A threshold of 140 mmHg systolic defines elevated values in office measurements.",
  ]),
  page(2, [
    "3. Treatment",
    "Drug X 10 mg once daily should be considered in patients with persistent symptoms. IIa B",
    "Routine use of drug Y is not recommended. III A",
    "Follow-up visits are planned every 6 months during the first two",
  ]),
  page(3, [
    "years after diagnosis, according to the clinical judgment of the physician.",
    "Further research on long term outcomes is needed in many populations.",
  ]),
].join("\f");

const NEW = [
  page(1, [
    "1. Introduction",
    "This document summarises evidence on imaginary disease in adults and was written by a task force of the society.",
    "2. Diagnosis",
    "Screening with blood pressure measurement is recommended in all adults over 40 years. I C",
    "A threshold of 130 mmHg systolic defines elevated values in office measurements.",
  ]),
  page(2, [
    "3. Treatment",
    "Drug X 20 mg once daily is recommended in patients with persistent symptoms. I A",
    "Drug Z may be considered as an alternative when drug X is not tolerated. IIb C",
    "Follow-up visits are planned every 6 months during the first two",
  ]),
  page(3, [
    "years after diagnosis, according to the clinical judgment of the physician.",
    "4. Special populations",
    "Pregnant women need individual assessment by an experienced specialist team.",
  ]),
].join("\f");

function doc(text: string, key: string): DocText {
  const extraction = pagesFromFulltext(text, 3, 3);
  const ref: DocRef = {
    libraryId: 1,
    itemKey: key,
    attachmentKey: `${key}PDF`,
    title: `Guideline ${key}`,
    md5: hash(text),
  };
  return { ref, extraction, blocks: toBlocks(extraction) };
}

test("pages: form feeds, running headers removed, printed labels kept", () => {
  const e = pagesFromFulltext(OLD, 3, 3);
  assert.equal(e.pages.length, 3);
  assert.equal(e.pageBreaks, true);
  assert.equal(e.status, "ok");
  assert.deepEqual(
    e.pages.map((p) => p.label),
    ["11", "12", "13"],
  );
  assert.equal(e.removedLines, 3);
  assert.ok(e.pages.every((p) => !p.lines.includes(HEADER)));
});

test("pages: scanned PDF, missing page breaks and truncation are reported", () => {
  const scanned = pagesFromFulltext("\f\f", 3, 3);
  assert.equal(scanned.status, "failed");
  assert.deepEqual(scanned.emptyPages, [1, 2, 3]);
  assert.ok(scanned.warnings.includes("no-text"));
  const flat = pagesFromFulltext(OLD.replace(/\f/g, ""), 3, 3);
  assert.equal(flat.pageBreaks, false);
  assert.ok(flat.warnings.includes("no-page-breaks"));
  assert.equal(toBlocks(flat)[0].loc.page, undefined);
  const part = pagesFromFulltext(OLD, 10, 3);
  assert.equal(part.status, "partial");
  assert.ok(part.warnings.includes("truncated"));
});

test("blocks: headings, sections, page locations, paragraph across pages", () => {
  const blocks = toBlocks(pagesFromFulltext(OLD, 3, 3));
  const h = blocks.filter((b) => b.kind === "heading").map((b) => b.text);
  assert.deepEqual(h, ["1. Introduction", "2. Diagnosis", "3. Treatment"]);
  const joined = blocks.find((b) => b.text.startsWith("Follow-up"))!;
  assert.match(joined.text, /first two years after diagnosis/);
  assert.deepEqual(joined.loc, { page: 2, label: "12" });
  assert.equal(joined.section, "3. Treatment");
  assert.equal(sectionKey("3.2 Drug treatment"), "drug treatment");
});

test("grades: ESC, GRADE, ACC/AHA, strength, Turkish class/level", () => {
  assert.deepEqual(detectGrade("Drug X is recommended. IIa B"), {
    system: "esc",
    cls: "IIa",
    level: "B",
    raw: "IIa B",
  });
  assert.equal(detectGrade("We recommend drug X (1B).")?.system, "grade");
  assert.equal(detectGrade("We recommend drug X (1B).")?.cls, "1");
  assert.equal(detectGrade("COR 2a LOE B-NR")?.level, "B-NR");
  assert.equal(
    detectGrade("Strong recommendation, moderate-quality evidence")?.cls,
    "strong",
  );
  const tr = detectGrade("Öneri sınıfı: IIa, Kanıt düzeyi: B");
  assert.equal(tr?.system, "tr-class");
  assert.equal(tr?.level, "B");
  assert.equal(
    detectGrade("Class I and II antiarrhythmic drugs differ."),
    undefined,
  );
});

test("classify: recommendation verbs, captions, numeric tables", () => {
  assert.equal(
    classify("Statins should be considered in patients with diabetes.").kind,
    "recommendation",
  );
  assert.equal(classify("Kan basıncı ölçümü önerilir.").kind, "recommendation");
  assert.equal(classify("Table 3 Drug doses").kind, "table");
  assert.equal(classify("10 20 30 40 50 60 70 80").kind, "table");
  assert.equal(classify("RECOMMENDATIONS FOR SCREENING").kind, "heading");
});

test("facts: numbers with units", () => {
  const f = extractFacts(
    "Target <130/80 mmHg, eGFR ≥ 60 mL/min/1.73 m2, HbA1c 7.0%, 10–20 mg daily for 12 weeks.",
  );
  assert.deepEqual(
    f.map((x) => [x.text, x.unit]),
    [
      ["<130/80 mmHg", "mmhg"],
      ["≥ 60 mL/min/1.73 m2", "ml/min/1.73m2"],
      ["7.0%", "%"],
      ["10–20 mg", "mg"],
      ["12 weeks", "week"],
    ],
  );
});

test("alignEqual: patience anchors and LCS leftovers", () => {
  assert.deepEqual(alignEqual(["a", "b", "c", "d"], ["a", "x", "c", "d"]), [
    [0, 0],
    [2, 2],
    [3, 3],
  ]);
  // Patience keeps the unique line as anchor (a valid, not maximal, alignment).
  assert.deepEqual(alignEqual(["x", "x", "y"], ["y", "x", "x"]), [[2, 0]]);
  assert.deepEqual(alignEqual([], ["a"]), []);
});

test("wordDiff marks inserted and deleted words", () => {
  const ops = wordDiff("Drug X 10 mg daily", "Drug X 20 mg daily")!;
  assert.deepEqual(
    ops.filter((o) => o.op !== "eq").map((o) => [o.op, o.text]),
    [
      ["del", "10"],
      ["ins", "20"],
    ],
  );
});

test("comparison: changed text, numbers, grades, unmatched, sections", () => {
  const r = compareDocuments(doc(OLD, "OLD"), doc(NEW, "NEW"), {
    gradingComparable: true,
    now: () => new Date("2030-01-01T00:00:00Z"),
  });
  const changed = r.changes.filter((c) => c.kind === "changed");
  const threshold = changed.find((c) => c.b!.text.includes("130 mmHg"))!;
  assert.deepEqual(threshold.facts, [
    { unit: "mmhg", a: ["140 mmHg"], b: ["130 mmHg"] },
  ]);
  assert.deepEqual(threshold.a!.loc, { page: 1, label: "11" });
  const drugX = changed.find((c) => c.b!.text.startsWith("Drug X"))!;
  assert.equal(drugX.blockKind, "recommendation");
  assert.equal(drugX.grade?.comparable, true);
  assert.equal(drugX.grade?.a?.cls, "IIa");
  assert.equal(drugX.grade?.b?.cls, "I");
  assert.deepEqual(drugX.facts[0], { unit: "mg", a: ["10 mg"], b: ["20 mg"] });
  // Drug Y has no counterpart: "only in A", never called removed.
  const onlyA = r.changes.filter((c) => c.kind === "only-a");
  assert.ok(onlyA.some((c) => c.a!.text.startsWith("Routine use of drug Y")));
  const onlyB = r.changes.filter((c) => c.kind === "only-b");
  assert.ok(onlyB.some((c) => c.b!.text.startsWith("Drug Z")));
  assert.deepEqual(r.sections.onlyB, ["4. Special populations"]);
  assert.equal(r.counts.recommendationsChanged, 1);
  assert.equal(r.counts.recommendationsOnlyA, 1);
  assert.equal(r.counts.recommendationsOnlyB, 1);
  assert.ok(r.counts.unchanged >= 5);
  // Unchanged text is not reported.
  assert.ok(!r.changes.some((c) => c.b?.text.startsWith("This document")));
});

test("comparison is deterministic and ids are stable", () => {
  const run = () =>
    compareDocuments(doc(OLD, "OLD"), doc(NEW, "NEW"), {
      gradingComparable: true,
      now: () => new Date("2030-01-01T00:00:00Z"),
    });
  assert.deepEqual(run(), run());
  assert.equal(
    new Set(run().changes.map((c) => c.id)).size,
    run().changes.length,
  );
});

test("different organizations: grades shown but never compared", () => {
  const r = compareDocuments(doc(OLD, "OLD"), doc(NEW, "NEW"), {
    gradingComparable: false,
  });
  const drugX = r.changes.find(
    (c) => c.kind === "changed" && c.b!.text.startsWith("Drug X"),
  )!;
  assert.equal(drugX.grade?.comparable, false);
  assert.ok(r.warnings.includes("grading-not-comparable"));
});

test("identical documents: no changes", () => {
  const r = compareDocuments(doc(OLD, "A"), doc(OLD, "B"), {
    gradingComparable: true,
  });
  assert.deepEqual(r.changes, []);
});

test("export: Markdown with locations and review marks; JSON round trip", () => {
  const r = compareDocuments(doc(OLD, "OLD"), doc(NEW, "NEW"), {
    gradingComparable: true,
  });
  const notable = r.changes.find((c) => c.facts.length)!;
  const record = {
    id: r.id,
    a: r.a.ref,
    b: r.b.ref,
    createdAt: r.createdAt,
    updatedAt: r.createdAt,
    reviewStatus: "in-review" as const,
    note: "checked doses",
    reviewed: [notable.id],
  };
  const mdText = toMarkdown(r, record, LABELS_TR);
  assert.match(mdText, /# Kılavuz sürüm karşılaştırması/);
  assert.match(mdText, /klinik anlamını yorumlamaz/);
  assert.match(
    mdText,
    /A: PDF s\. 1 \(basılı s\. 11\) → B: PDF s\. 1 \(basılı s\. 11\)/,
  );
  assert.match(mdText, /✓ \(incelendi\)/);
  assert.match(mdText, /Yalnızca A'daki öneriler/);
  assert.ok(!/^#+ .*kaldır/im.test(mdText));
  const en = toMarkdown(r, undefined, LABELS_EN);
  assert.match(en, /~~10~~|~~10 mg~~/);
  const json = JSON.parse(toJson(r, record));
  assert.equal(json.format, "zgt-comparison");
  assert.equal(json.review.status, "in-review");
  assert.equal(json.changes.length, r.changes.length);
  assert.equal(json.a.extraction.pages, undefined);
  assert.equal(formatLocation({}, LABELS_EN), "page unknown");
});

test("similarity ignores case and stop words", () => {
  assert.equal(similarity("The Drug is GOOD", "drug good"), 1);
  assert.ok(similarity("drug x daily", "completely different words") < 0.2);
});

test("schema 5 files migrate to 6; comparison records validate", async () => {
  const { createEmptyStore, validateAndMigrate, SchemaError } =
    await import("../../src/storage/migrations.ts");
  const v5: Record<string, unknown> = {
    ...createEmptyStore(),
    schemaVersion: 5,
  };
  delete v5.comparisons;
  assert.deepEqual(validateAndMigrate(v5).comparisons, []);
  const rec = {
    id: "x:y",
    a: { libraryId: 1, itemKey: "A", attachmentKey: "AP", title: "A" },
    b: { libraryId: 1, itemKey: "B", attachmentKey: "BP", title: "B" },
    createdAt: "2030-01-01T00:00:00Z",
    updatedAt: "2030-01-01T00:00:00Z",
    reviewStatus: "in-review",
    reviewed: ["abc"],
  };
  assert.equal(
    validateAndMigrate({ ...createEmptyStore(), comparisons: [rec] })
      .comparisons.length,
    1,
  );
  assert.throws(
    () =>
      validateAndMigrate({
        ...createEmptyStore(),
        comparisons: [{ ...rec, reviewStatus: "done" }],
      }),
    SchemaError,
  );
});

test("page number read from a running header line", () => {
  const pages = [1, 2, 3, 4].map(
    (n) =>
      `SMITH ET AL. ${100 + n}\nParagraph ${n} with enough words to be a real block of text here.\nTHYROID Volume 9, 2030\n\n`,
  );
  const e = pagesFromFulltext(pages.join("\f"), 4, 4);
  assert.deepEqual(
    e.pages.map((p) => p.label),
    ["101", "102", "103", "104"],
  );
});

test("grade on one side only is a comparable difference", async () => {
  const { gradeChange } = await import("../../src/compare/diff.ts");
  const blk = (text: string) => toBlocks(pagesFromFulltext(text, 1, 1))[0];
  const a = blk("Patients should be offered drug X for at least a year.");
  const b = blk(
    "Patients should be offered drug X for at least a year. (Strong recommendation, high-quality evidence)",
  );
  const g = gradeChange(a, b, true)!;
  assert.equal(g.comparable, true);
  assert.equal(g.a, undefined);
  assert.equal(g.b?.cls, "strong");
});

test("weakly similar pairs are shown side by side, not as a word diff", () => {
  const A = doc(
    page(1, [
      "Imaging with ultrasound and computed tomography of the neck is suggested before surgery in patients with large nodules and suspicious lymph nodes.",
    ]) +
      "\f" +
      page(2, ["Plain filler paragraph for page two with several words."]) +
      "\f" +
      page(3, ["Plain filler paragraph for page three with several words."]),
    "A",
  );
  const B = doc(
    page(1, [
      "Neck ultrasound probably performs comparably with computed tomography for the detection of nodal disease in patients before surgery.",
    ]) +
      "\f" +
      page(2, ["Plain filler paragraph for page two with several words."]) +
      "\f" +
      page(3, ["Plain filler paragraph for page three with several words."]),
    "B",
  );
  const r = compareDocuments(A, B, { gradingComparable: true });
  const c = r.changes.find((x) => x.kind === "changed");
  if (c) {
    assert.ok(c.similarity! < 0.6);
    assert.equal(c.words, undefined);
  }
});

test("large documents compare quickly (indexed pairing)", () => {
  const words =
    "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon".split(
      " ",
    );
  const para = (i: number, v: number) =>
    `Paragraph ${i} ${words[i % 20]} ${words[(i * 7) % 20]} ${words[(i * 3) % 20]} measure ${i} item ${i * 2} value ${v} mg daily dose.`;
  const mk = (v: number) =>
    Array.from({ length: 200 }, (_, p) =>
      page(
        p,
        Array.from({ length: 12 }, (_, k) => para(p * 12 + k, k === 3 ? v : 5)),
      ),
    ).join("\f");
  const t0 = Date.now();
  const A = doc(mk(10), "A");
  const B = doc(mk(20), "B");
  const r = compareDocuments(A, B, { gradingComparable: true });
  const ms = Date.now() - t0;
  assert.ok(A.blocks.length > 2000);
  assert.equal(r.counts.changed, 200);
  assert.ok(ms < 5000, `took ${ms} ms`);
});
