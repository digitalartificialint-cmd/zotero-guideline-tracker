/**
 * Comparison window (Phase 8): two versions side by side as a list of
 * differences with their PDF location, review marks and export. It shows
 * text differences only; it does not interpret them.
 */
import { isNotable } from "../compare/diff.ts";
import {
  LABELS_EN,
  LABELS_TR,
  formatGrade,
  formatLocation,
  toJson,
  toMarkdown,
} from "../compare/report.ts";
import type { ReportLabels } from "../compare/report.ts";
import type {
  BlockRef,
  Change,
  ComparisonRecord,
  ComparisonResult,
  ReviewStatus,
} from "../compare/types.ts";
import {
  getComparisonRecord,
  updateReview,
} from "../services/comparisonService.ts";
import { notify } from "../services/notificationService.ts";
import { getString } from "../platform/l10n.ts";
import { isWindowAlive } from "../platform/windows.ts";
import {
  button,
  currentFocusKey,
  dropdown,
  el,
  focusKey,
  restoreFocus,
  searchBox,
} from "./dom.ts";
import { PLUGIN, chooseSavePath } from "../platform/plugin.ts";

type Filter =
  "notable" | "recommendations" | "changed" | "only-b" | "only-a" | "all";

const PAGE = 150;

let win: Window | undefined;
let result: ComparisonResult | undefined;
let record: ComparisonRecord | undefined;
const state = {
  filter: "notable" as Filter,
  query: "",
  hideReviewed: false,
  shown: PAGE,
};

function labels(): ReportLabels {
  return String(Zotero.locale).startsWith("tr") ? LABELS_TR : LABELS_EN;
}

export async function openComparison(r: ComparisonResult): Promise<void> {
  result = r;
  record = getComparisonRecord(r.id);
  state.filter = r.changes.some(isNotable) ? "notable" : "all";
  state.query = "";
  state.shown = PAGE;
  if (isWindowAlive(win)) {
    win!.focus();
    render(true);
    return;
  }
  const w = Zotero.getMainWindow().openDialog(
    `chrome://${PLUGIN.ref}/content/comparison.xhtml`,
    `${PLUGIN.ref}-comparison`,
    "chrome,dialog=no,resizable,centerscreen,width=1180,height=860",
  ) as Window | null;
  if (!w) return;
  win = w;
  await new Promise<void>((resolve) =>
    w.addEventListener("load", () => resolve(), { once: true }),
  );
  w.addEventListener("unload", () => {
    win = undefined;
  });
  w.document.title = getString("cmp-title");
  render(true);
}

export function closeComparison(): void {
  if (isWindowAlive(win)) win!.close();
  win = undefined;
  result = undefined;
  record = undefined;
}

function matches(c: Change): boolean {
  switch (state.filter) {
    case "notable":
      if (!isNotable(c)) return false;
      break;
    case "recommendations":
      if (c.blockKind !== "recommendation") return false;
      break;
    case "changed":
      if (c.kind !== "changed") return false;
      break;
    case "only-a":
    case "only-b":
      if (c.kind !== state.filter) return false;
      break;
  }
  if (state.hideReviewed && record?.reviewed.includes(c.id)) return false;
  if (state.query) {
    const q = state.query.toLocaleLowerCase();
    const hay = `${c.a?.text ?? ""} ${c.b?.text ?? ""} ${c.a?.section ?? ""} ${c.b?.section ?? ""}`;
    if (!hay.toLocaleLowerCase().includes(q)) return false;
  }
  return true;
}

function count(f: Filter): number {
  const saved = state.filter;
  const hide = state.hideReviewed;
  const q = state.query;
  state.filter = f;
  state.hideReviewed = false;
  state.query = "";
  const n = result!.changes.filter(matches).length;
  state.filter = saved;
  state.hideReviewed = hide;
  state.query = q;
  return n;
}

/** Open the PDF at the page of a block. */
function openAt(side: "a" | "b", ref: BlockRef): void {
  const doc = side === "a" ? result!.a.ref : result!.b.ref;
  const att = Zotero.Items.getByLibraryAndKey(
    doc.libraryId,
    doc.attachmentKey,
  ) as Zotero.Item | false;
  if (!att) {
    notify(getString("cmp-pdf-missing"), "fail");
    return;
  }
  const location =
    ref.loc.page !== undefined ? { pageIndex: ref.loc.page - 1 } : undefined;
  void (Zotero as any).Reader.open(att.id, location);
}

function render(resetScroll = false): void {
  if (!isWindowAlive(win) || !result) return;
  const doc = win!.document;
  const root = doc.getElementById("zgt-root");
  if (!root) return;
  const list = doc.querySelector(".cmp-list") as HTMLElement | null;
  const scroll = resetScroll ? 0 : (list?.scrollTop ?? 0);
  const focused = currentFocusKey(doc);
  const active = doc.activeElement as HTMLInputElement | null;
  const caret = active?.id === "cmp-search" ? active.selectionStart : undefined;
  root.replaceChildren(
    renderHeader(doc),
    renderDocs(doc),
    renderToolbar(doc),
    renderList(doc),
  );
  const nl = doc.querySelector(".cmp-list") as HTMLElement | null;
  if (nl) nl.scrollTop = scroll;
  restoreFocus(root, focused);
  if (caret !== undefined && caret !== null) {
    const s = doc.getElementById("cmp-search") as HTMLInputElement | null;
    s?.focus();
    s?.setSelectionRange(caret, caret);
  }
}

function renderHeader(doc: Document): HTMLElement {
  const r = result!;
  const L = labels();
  const status: ReviewStatus = record?.reviewStatus ?? "not-reviewed";
  const reviewSel = dropdown(
    doc,
    (["not-reviewed", "in-review", "reviewed"] as ReviewStatus[]).map((s) => ({
      value: s,
      label: L.reviewStatus[s],
    })),
    status,
    async (v) => {
      record = await updateReview(r.id, { status: v as ReviewStatus });
      render();
    },
    { title: getString("cmp-review-status"), disabled: !record },
  );
  const reviewedCount = record?.reviewed.length ?? 0;
  return el(doc, "header", {}, [
    el(doc, "h1", { text: getString("cmp-title") }),
    el(doc, "span", {
      class: "meta",
      text: getString("cmp-review-progress", {
        args: { done: reviewedCount, total: r.changes.length },
      }),
    }),
    el(doc, "label", { text: getString("cmp-review-status") }),
    reviewSel,
    button(doc, getString("cmp-export-md"), () => void exportAs("md")),
    button(doc, getString("cmp-export-json"), () => void exportAs("json")),
  ]);
}

function sideBox(
  doc: Document,
  label: string,
  side: ComparisonResult["a"],
): HTMLElement {
  const L = labels();
  const e = side.extraction;
  const lines = [
    `${side.ref.date ?? ""}${side.ref.date ? " · " : ""}${e.totalPages} ${L.pages} · ${L.extraction}: ${L.extractionStatus[e.status]}`,
  ];
  for (const w of e.warnings) lines.push(L.warnings[w] ?? w);
  if (e.emptyPages.length && e.emptyPages.length <= 30)
    lines.push(`${L.emptyPages}: ${e.emptyPages.join(", ")}`);
  return el(doc, "div", { class: `side ${e.status}` }, [
    el(doc, "div", { class: "side-label", text: label }),
    el(doc, "div", { class: "side-title", text: side.ref.title }),
    ...lines.map((t, i) =>
      el(doc, "div", {
        class: i === 0 ? "side-meta" : "side-warn",
        text: t,
      }),
    ),
  ]);
}

function renderDocs(doc: Document): HTMLElement {
  const r = result!;
  const L = labels();
  const notes: HTMLElement[] = [
    el(doc, "p", { class: "disclaimer", text: L.disclaimer }),
  ];
  if (!r.gradingComparable)
    notes.push(
      el(doc, "p", {
        class: "disclaimer",
        text: L.warnings["grading-not-comparable"],
      }),
    );
  if (r.sections.onlyB.length || r.sections.onlyA.length)
    notes.push(
      el(doc, "details", { class: "sections" }, [
        el(doc, "summary", {
          text: getString("cmp-sections", {
            args: {
              matched: r.sections.matched,
              onlyB: r.sections.onlyB.length,
              onlyA: r.sections.onlyA.length,
            },
          }),
        }),
        ...(r.sections.onlyB.length
          ? [
              el(doc, "div", { class: "sec-head", text: L.sectionsOnlyB }),
              ...r.sections.onlyB.map((s) =>
                el(doc, "div", { class: "sec only-b", text: s }),
              ),
            ]
          : []),
        ...(r.sections.onlyA.length
          ? [
              el(doc, "div", { class: "sec-head", text: L.sectionsOnlyA }),
              ...r.sections.onlyA.map((s) =>
                el(doc, "div", { class: "sec only-a", text: s }),
              ),
            ]
          : []),
      ]),
    );
  return el(doc, "section", { class: "docs" }, [
    el(doc, "div", { class: "sides" }, [
      sideBox(doc, L.older, r.a),
      sideBox(doc, L.newer, r.b),
    ]),
    ...notes,
  ]);
}

function renderToolbar(doc: Document): HTMLElement {
  const filters: Filter[] = [
    "notable",
    "recommendations",
    "changed",
    "only-b",
    "only-a",
    "all",
  ];
  const tabs = el(
    doc,
    "div",
    { class: "tabs" },
    filters.map((f) => {
      const b = button(
        doc,
        `${getString(`cmp-filter-${f}` as any)} (${count(f)})`,
        () => {
          state.filter = f;
          state.shown = PAGE;
          render(true);
        },
      );
      if (state.filter === f) b.classList.add("active");
      b.setAttribute("aria-pressed", String(state.filter === f));
      return focusKey(b, `filter:${f}`);
    }),
  );
  const search = searchBox(doc, getString("cmp-search"), state.query);
  search.id = "cmp-search";
  let timer: number | undefined;
  search.addEventListener("input", () => {
    if (timer) win!.clearTimeout(timer);
    timer = win!.setTimeout(() => {
      state.query = search.value;
      state.shown = PAGE;
      render(true);
    }, 250);
  });
  const hide = focusKey(el(doc, "input"), "hide-reviewed");
  hide.type = "checkbox";
  hide.checked = state.hideReviewed;
  hide.addEventListener("change", () => {
    state.hideReviewed = hide.checked;
    render(true);
  });
  return el(doc, "div", { class: "toolbar" }, [
    tabs,
    search,
    el(doc, "label", { class: "hide-reviewed" }, [
      hide,
      doc.createTextNode(getString("cmp-hide-reviewed")),
    ]),
  ]);
}

function locLink(doc: Document, side: "a" | "b", ref: BlockRef): HTMLElement {
  const a = el(doc, "a", {
    class: "loc",
    text: `${side.toUpperCase()}: ${formatLocation(ref.loc, labels())}`,
    title: getString("cmp-open-pdf"),
  });
  a.setAttribute("href", "#");
  a.addEventListener("click", (e) => {
    e.preventDefault();
    openAt(side, ref);
  });
  return a;
}

function renderWords(doc: Document, c: Change): HTMLElement {
  const box = el(doc, "div", { class: "words" });
  for (const w of c.words ?? [])
    box.appendChild(
      w.op === "eq"
        ? doc.createTextNode(w.text)
        : el(doc, w.op === "del" ? "del" : "ins", { text: w.text }),
    );
  return box;
}

function renderChange(doc: Document, c: Change): HTMLElement {
  const L = labels();
  const reviewed = !!record?.reviewed.includes(c.id);
  const badgeKey =
    c.kind === "changed"
      ? "cmp-kind-changed"
      : c.kind === "only-a"
        ? "cmp-kind-only-a"
        : "cmp-kind-only-b";
  const head: HTMLElement[] = [
    el(doc, "span", {
      class: `badge ${c.kind === "changed" ? "warn" : c.kind === "only-b" ? "ok" : "bad"}`,
      text: getString(badgeKey),
    }),
  ];
  if (c.blockKind === "recommendation")
    head.push(
      el(doc, "span", { class: "badge rec", text: getString("cmp-rec") }),
    );
  if (c.a) head.push(locLink(doc, "a", c.a));
  if (c.b) head.push(locLink(doc, "b", c.b));
  const section = c.b?.section ?? c.a?.section;
  if (section) head.push(el(doc, "span", { class: "section", text: section }));
  const box = el(doc, "label", { class: "mark" });
  const cb = focusKey(el(doc, "input"), `reviewed:${c.id}`);
  cb.type = "checkbox";
  cb.checked = reviewed;
  cb.disabled = !record;
  cb.addEventListener("change", async () => {
    record = await updateReview(result!.id, {
      reviewed: { changeId: c.id, on: cb.checked },
    });
    render();
  });
  box.append(cb, doc.createTextNode(L.reviewedMark));
  head.push(box);

  const body: HTMLElement[] = [];
  if (c.grade)
    body.push(
      el(doc, "div", {
        class: `grade${c.grade.comparable ? "" : " not-comparable"}`,
        text: `${L.grade}: ${formatGrade(c.grade.a)} → ${formatGrade(c.grade.b)}${c.grade.comparable ? "" : ` (${L.gradeNotComparable})`}`,
      }),
    );
  for (const f of c.facts)
    body.push(
      el(doc, "div", {
        class: "fact",
        text: `${L.numbers} [${f.unit}]: ${f.a.join(", ") || L.none} → ${f.b.join(", ") || L.none}`,
      }),
    );
  if (c.kind === "changed") {
    if (c.words) body.push(renderWords(doc, c));
    else
      body.push(
        el(doc, "div", { class: "text a", text: c.a!.text }),
        el(doc, "div", { class: "text b", text: c.b!.text }),
      );
  } else {
    const r = c.a ?? c.b!;
    if (r.grade)
      body.push(
        el(doc, "div", {
          class: "grade",
          text: `${L.grade}: ${formatGrade(r.grade)}`,
        }),
      );
    body.push(el(doc, "div", { class: `text ${c.kind}`, text: r.text }));
  }
  return el(doc, "article", { class: `change${reviewed ? " reviewed" : ""}` }, [
    el(doc, "div", { class: "change-head" }, head),
    ...body,
  ]);
}

function renderList(doc: Document): HTMLElement {
  const all = result!.changes.filter(matches);
  const list = el(doc, "main", { class: "cmp-list" });
  if (!result!.changes.length) {
    list.appendChild(
      el(doc, "div", { class: "empty", text: getString("cmp-no-changes") }),
    );
    return list;
  }
  if (!all.length) {
    list.appendChild(
      el(doc, "div", { class: "empty", text: getString("cmp-no-match") }),
    );
    return list;
  }
  for (const c of all.slice(0, state.shown))
    list.appendChild(renderChange(doc, c));
  if (all.length > state.shown)
    list.appendChild(
      button(
        doc,
        getString("cmp-more", { args: { count: all.length - state.shown } }),
        () => {
          state.shown += PAGE;
          render();
        },
      ),
    );
  return list;
}

function safeName(s: string): string {
  return (
    s
      .replace(/[\\/:*?"<>|]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "comparison"
  );
}

async function exportAs(kind: "md" | "json"): Promise<void> {
  if (!result) return;
  const r = result;
  const name = `${safeName(r.b.ref.title)} - ${getString("cmp-file-suffix")}.${kind}`;
  const path = await chooseSavePath(
    getString(kind === "md" ? "cmp-export-md" : "cmp-export-json"),
    kind === "md" ? [["Markdown", "*.md"]] : [["JSON", "*.json"]],
    name,
    win,
  );
  if (!path) return;
  try {
    const text =
      kind === "md" ? toMarkdown(r, record, labels()) : toJson(r, record);
    await Zotero.File.putContentsAsync(path, text);
    notify(getString("cmp-exported", { args: { path } }), "success");
  } catch (e) {
    notify(
      getString("error-generic", { args: { message: String(e) } }),
      "fail",
    );
  }
}
