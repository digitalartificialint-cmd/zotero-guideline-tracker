/**
 * Deterministic comparison of two versions (AGENTS §12, steps 4–8).
 *
 * 1. Identical blocks are aligned with a patience diff (unique lines as
 *    anchors, LCS for small leftovers).
 * 2. In each gap, blocks are paired in order when similar enough
 *    ("changed"); recommendations and the rest are also paired across the
 *    document when they moved.
 * 3. Whatever is left is "only in A" / "only in B": not matched, which does
 *    not mean removed or new.
 * Numbers with units and grades are compared for changed pairs. Grades are
 * compared only within one grading system and one organization.
 */
import { sectionKey, tokens } from "./extract.ts";
import type {
  Block,
  BlockRef,
  Change,
  ComparisonCounts,
  ComparisonResult,
  DocText,
  FactChange,
  GradeChange,
  WordOp,
} from "./types.ts";

/** Pairs below this similarity are not called the same text. */
export const PAIR_MIN = 0.5;
/** Below this, a word-level diff is unreadable: show A and B instead. */
export const WORDS_MIN = 0.6;
/** Moved recommendations / paragraphs need more overlap. */
export const MOVED_MIN = 0.65;
const LCS_MAX_CELLS = 250_000;

// ---- ids ----

/** FNV-1a 32-bit, hex. Stable across runs and platforms. */
export function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

// ---- alignment of identical blocks ----

/** Longest common subsequence of equal keys (small ranges only). */
function lcs(
  a: string[],
  b: string[],
  aLo: number,
  aHi: number,
  bLo: number,
  bHi: number,
  out: Array<[number, number]>,
): void {
  const n = aHi - aLo;
  const m = bHi - bLo;
  if (!n || !m || n * m > LCS_MAX_CELLS) return;
  const dp: Uint32Array[] = Array.from(
    { length: n + 1 },
    () => new Uint32Array(m + 1),
  );
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] =
        a[aLo + i] === b[bLo + j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[aLo + i] === b[bLo + j]) {
      out.push([aLo + i, bLo + j]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
}

/** Patience diff: matched index pairs, increasing in both sequences. */
export function alignEqual(a: string[], b: string[]): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const rec = (aLo: number, aHi: number, bLo: number, bHi: number) => {
    // Common prefix / suffix.
    while (aLo < aHi && bLo < bHi && a[aLo] === b[bLo]) {
      out.push([aLo++, bLo++]);
    }
    const tail: Array<[number, number]> = [];
    while (aLo < aHi && bLo < bHi && a[aHi - 1] === b[bHi - 1]) {
      tail.unshift([--aHi, --bHi]);
    }
    if (aLo < aHi && bLo < bHi) {
      const count = new Map<string, [number, number, number, number]>();
      for (let i = aLo; i < aHi; i++) {
        const c = count.get(a[i]) ?? [0, 0, -1, -1];
        c[0]++;
        c[2] = i;
        count.set(a[i], c);
      }
      for (let j = bLo; j < bHi; j++) {
        const c = count.get(b[j]);
        if (c) {
          c[1]++;
          c[3] = j;
        }
      }
      const uniq = [...count.values()]
        .filter((c) => c[0] === 1 && c[1] === 1)
        .map((c) => [c[2], c[3]] as [number, number])
        .sort((x, y) => x[0] - y[0]);
      // Longest increasing subsequence on the B index.
      const anchors = lis(uniq);
      if (!anchors.length) lcs(a, b, aLo, aHi, bLo, bHi, out);
      else {
        let pa = aLo;
        let pb = bLo;
        for (const [ia, ib] of anchors) {
          rec(pa, ia, pb, ib);
          out.push([ia, ib]);
          pa = ia + 1;
          pb = ib + 1;
        }
        rec(pa, aHi, pb, bHi);
      }
    }
    out.push(...tail);
  };
  rec(0, a.length, 0, b.length);
  return out.sort((x, y) => x[0] - y[0]);
}

function lis(pairs: Array<[number, number]>): Array<[number, number]> {
  const tails: number[] = [];
  const prev: number[] = new Array(pairs.length).fill(-1);
  for (let i = 0; i < pairs.length; i++) {
    const v = pairs[i][1];
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (pairs[tails[mid]][1] < v) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0) prev[i] = tails[lo - 1];
    tails[lo] = i;
  }
  const res: Array<[number, number]> = [];
  for (let k = tails.at(-1) ?? -1; k >= 0; k = prev[k]) res.unshift(pairs[k]);
  return res;
}

// ---- word diff ----

function wordTokens(s: string): string[] {
  return s.match(/\s+|[\p{L}\p{N}]+(?:[.,]\d+)?|[^\s\p{L}\p{N}]/gu) ?? [];
}

/** Word-level diff of two texts (LCS); undefined if too long. */
export function wordDiff(a: string, b: string): WordOp[] | undefined {
  const A = wordTokens(a);
  const B = wordTokens(b);
  if (A.length * B.length > LCS_MAX_CELLS) return undefined;
  const n = A.length;
  const m = B.length;
  const dp: Uint32Array[] = Array.from(
    { length: n + 1 },
    () => new Uint32Array(m + 1),
  );
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      dp[i][j] =
        A[i] === B[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops: WordOp[] = [];
  const push = (op: WordOp["op"], text: string) => {
    const last = ops.at(-1);
    if (last && last.op === op) last.text += text;
    else ops.push({ op, text });
  };
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && A[i] === B[j]) {
      push("eq", A[i]);
      i++;
      j++;
    } else if (i < n && (j >= m || dp[i + 1][j] >= dp[i][j + 1])) {
      // Deletion first, so a replacement reads "old → new".
      push("del", A[i++]);
    } else push("ins", B[j++]);
  }
  // Whitespace-only edits read as unchanged.
  return ops.map((o) =>
    o.op !== "eq" && !o.text.trim() ? { op: "eq", text: o.text } : o,
  );
}

// ---- facts and grades ----

export function factChanges(a: Block, b: Block): FactChange[] {
  const units = new Set([...a.facts, ...b.facts].map((f) => f.unit));
  const out: FactChange[] = [];
  for (const unit of [...units].sort()) {
    const fa = a.facts.filter((f) => f.unit === unit).map((f) => f.text);
    const fb = b.facts.filter((f) => f.unit === unit).map((f) => f.text);
    const key = (xs: string[]) =>
      xs
        .map((x) => x.replace(/\s/g, "").replace(",", "."))
        .sort()
        .join("|");
    if (key(fa) !== key(fb)) out.push({ unit, a: fa, b: fb });
  }
  return out;
}

export function gradeChange(
  a: Block,
  b: Block,
  gradingComparable: boolean,
): GradeChange | undefined {
  if (!a.grade && !b.grade) return undefined;
  // A grade on one side only is a difference, not a comparison problem.
  const comparable =
    gradingComparable &&
    (!a.grade || !b.grade || a.grade.system === b.grade.system);
  if (
    comparable &&
    a.grade &&
    b.grade &&
    a.grade.cls === b.grade.cls &&
    a.grade.level === b.grade.level
  )
    return undefined;
  return { a: a.grade, b: b.grade, comparable };
}

// ---- comparison ----

function ref(b: Block): BlockRef {
  return {
    n: b.n,
    kind: b.kind,
    text: b.text,
    loc: b.loc,
    ...(b.section ? { section: b.section } : {}),
    ...(b.grade ? { grade: b.grade } : {}),
  };
}

function isRec(b?: Block): boolean {
  return b?.kind === "recommendation";
}

/**
 * Pair unmatched blocks best-first. Candidates come from an index of
 * content words, so only blocks that share words are scored. A pair needs
 * PAIR_MIN when both blocks lie in the same gap between identical anchors,
 * and MOVED_MIN anywhere else (moved text). Headings pair only with
 * headings. Ties are broken by position, so the result is deterministic.
 */
export function pairBlocks(
  as: Block[],
  bs: Block[],
  gapA: Map<number, number>,
  gapB: Map<number, number>,
): Array<[Block, Block, number]> {
  const tokA = new Map(as.map((x) => [x.n, new Set(tokens(x.text))]));
  const tokB = new Map(bs.map((y) => [y.n, new Set(tokens(y.text))]));
  const index = new Map<string, number[]>();
  bs.forEach((y, j) => {
    for (const t of tokB.get(y.n)!) {
      const list = index.get(t);
      if (list) list.push(j);
      else index.set(t, [j]);
    }
  });
  const cand: Array<[number, number, number]> = [];
  const shared = new Map<number, number>();
  as.forEach((x, i) => {
    const ta = tokA.get(x.n)!;
    if (!ta.size) return;
    shared.clear();
    for (const t of ta)
      for (const j of index.get(t) ?? [])
        shared.set(j, (shared.get(j) ?? 0) + 1);
    for (const [j, common] of shared) {
      const y = bs[j];
      if ((x.kind === "heading") !== (y.kind === "heading")) continue;
      const sim = (2 * common) / (ta.size + tokB.get(y.n)!.size);
      const min = gapA.get(x.n) === gapB.get(y.n) ? PAIR_MIN : MOVED_MIN;
      if (sim >= min) cand.push([i, j, sim]);
    }
  });
  cand.sort((p, q) => q[2] - p[2] || p[0] - q[0] || p[1] - q[1]);
  const usedA = new Set<number>();
  const usedB = new Set<number>();
  const out: Array<[Block, Block, number]> = [];
  for (const [i, j, sim] of cand) {
    if (usedA.has(i) || usedB.has(j)) continue;
    usedA.add(i);
    usedB.add(j);
    out.push([as[i], bs[j], sim]);
  }
  return out;
}

export interface CompareOptions {
  /** Same organization (and so the same grading habits). */
  gradingComparable: boolean;
  now?: () => Date;
}

export function compareDocuments(
  A: DocText,
  B: DocText,
  opts: CompareOptions,
): ComparisonResult {
  const a = A.blocks;
  const b = B.blocks;
  const equal = alignEqual(
    a.map((x) => x.norm),
    b.map((x) => x.norm),
  );

  // Each unmatched block belongs to the gap after the k-th anchor.
  const matchedA = new Set(equal.map(([i]) => i));
  const matchedB = new Set(equal.map(([, j]) => j));
  const gapA = new Map<number, number>();
  const gapB = new Map<number, number>();
  {
    let k = 0;
    for (const x of a) {
      if (matchedA.has(x.n)) k++;
      else gapA.set(x.n, k);
    }
    k = 0;
    for (const y of b) {
      if (matchedB.has(y.n)) k++;
      else gapB.set(y.n, k);
    }
  }
  const pairs = pairBlocks(
    a.filter((x) => !matchedA.has(x.n)),
    b.filter((y) => !matchedB.has(y.n)),
    gapA,
    gapB,
  );
  for (const [x, y] of pairs) {
    matchedA.add(x.n);
    matchedB.add(y.n);
  }

  const changes: Change[] = [];
  let sameText = 0;
  for (const [x, y, sim] of pairs) {
    // Repeated identical text that the anchors left out.
    if (x.norm === y.norm) {
      sameText++;
      continue;
    }
    const facts = factChanges(x, y);
    const grade = gradeChange(x, y, opts.gradingComparable);
    changes.push({
      id: hash(`changed|${x.norm}|${y.norm}`),
      kind: "changed",
      blockKind: isRec(x) || isRec(y) ? "recommendation" : y.kind,
      a: ref(x),
      b: ref(y),
      similarity: Math.round(sim * 100) / 100,
      ...(sim >= WORDS_MIN ? { words: wordDiff(x.text, y.text) } : {}),
      facts,
      ...(grade ? { grade } : {}),
    });
  }
  for (const x of a)
    if (!matchedA.has(x.n))
      changes.push({
        id: hash(`only-a|${x.norm}`),
        kind: "only-a",
        blockKind: x.kind,
        a: ref(x),
        facts: [],
      });
  for (const y of b)
    if (!matchedB.has(y.n))
      changes.push({
        id: hash(`only-b|${y.norm}`),
        kind: "only-b",
        blockKind: y.kind,
        b: ref(y),
        facts: [],
      });
  // Document order: by B position, then A position.
  changes.sort(
    (p, q) =>
      (p.b?.n ?? p.a!.n) - (q.b?.n ?? q.a!.n) ||
      (p.a?.n ?? -1) - (q.a?.n ?? -1),
  );

  // Sections by heading text without numbers.
  const keysA = new Map(
    a
      .filter((x) => x.kind === "heading")
      .map((x) => [sectionKey(x.text), x.text]),
  );
  const keysB = new Map(
    b
      .filter((x) => x.kind === "heading")
      .map((x) => [sectionKey(x.text), x.text]),
  );
  const sections = {
    matched: [...keysA.keys()].filter((k) => keysB.has(k)).length,
    onlyA: [...keysA].filter(([k]) => !keysB.has(k)).map(([, t]) => t),
    onlyB: [...keysB].filter(([k]) => !keysA.has(k)).map(([, t]) => t),
  };

  const counts: ComparisonCounts = {
    blocksA: a.length,
    blocksB: b.length,
    unchanged: equal.length + sameText,
    changed: changes.filter((c) => c.kind === "changed").length,
    onlyA: changes.filter((c) => c.kind === "only-a").length,
    onlyB: changes.filter((c) => c.kind === "only-b").length,
    recommendationsA: a.filter(isRec).length,
    recommendationsB: b.filter(isRec).length,
    recommendationsChanged: changes.filter(
      (c) => c.kind === "changed" && c.blockKind === "recommendation",
    ).length,
    recommendationsOnlyA: changes.filter(
      (c) => c.kind === "only-a" && c.blockKind === "recommendation",
    ).length,
    recommendationsOnlyB: changes.filter(
      (c) => c.kind === "only-b" && c.blockKind === "recommendation",
    ).length,
    gradeChanges: changes.filter((c) => c.grade).length,
    factChanges: changes.filter((c) => c.facts.length).length,
  };

  const strip = (d: DocText) => {
    const { pages: _pages, ...rest } = d.extraction;
    return { ref: d.ref, extraction: rest };
  };
  const warnings: string[] = [];
  if (!opts.gradingComparable) warnings.push("grading-not-comparable");
  if (A.extraction.status !== "ok") warnings.push("extraction-a");
  if (B.extraction.status !== "ok") warnings.push("extraction-b");
  return {
    id: `${A.ref.md5 ?? A.ref.attachmentKey}:${B.ref.md5 ?? B.ref.attachmentKey}`,
    createdAt: (opts.now ? opts.now() : new Date()).toISOString(),
    a: strip(A),
    b: strip(B),
    gradingComparable: opts.gradingComparable,
    sections,
    changes,
    counts,
    warnings,
  };
}

/** Changes that matter most for review: grades, numbers, recommendations. */
export function isNotable(c: Change): boolean {
  return !!c.grade || c.facts.length > 0 || c.blockKind === "recommendation";
}
