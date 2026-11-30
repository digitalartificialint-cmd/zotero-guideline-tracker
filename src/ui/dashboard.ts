/**
 * Guideline dashboard (Phase 6): summary of tracked guidelines by status,
 * filters (status, organization, search), a table with the local version,
 * the candidate version, last / last successful check, source and status,
 * and a detail pane with status evidence, candidates (score breakdown,
 * accept / reject / undo), version history and the official page.
 * Selection and scroll positions are kept across refreshes.
 */
import { schedulerStatusText } from "../services/schedulerRuntime.ts";
import { CATALOG } from "../catalog/catalogData.ts";
import type { GuidelineKind, UpdateCandidate } from "../core/models.ts";
import { getString } from "../platform/l10n.ts";
import { isWindowAlive } from "../platform/windows.ts";
import { getCatalogRepository } from "../services/catalogService.ts";
import {
  acceptCandidate,
  cancelUpdateCheck,
  isUpdateCheckRunning,
  onUpdatesChanged,
  rejectCandidate,
  resetCandidate,
  runUpdateCheck,
} from "../services/updateActions.ts";
import {
  downloadMissingPdfs,
  isPdfDownloadRunning,
} from "../services/pdfService.ts";
import { openCatalogWindow } from "./catalogWindow.ts";
import { openComparison } from "./comparison.ts";
import {
  compareItems,
  isComparisonRunning,
} from "../services/comparisonService.ts";
import { archiveItems, linkFamily } from "../services/archiveService.ts";
import {
  activatable,
  button,
  currentFocusKey,
  dropdown,
  el,
  focusKey,
  restoreFocus,
  searchBox,
} from "./dom.ts";
import {
  ROW_STATUSES,
  buildRows,
  countRows,
  documentUrl,
  evidenceLines,
  filterRows,
  officialUrl,
  organizationOptions,
  rowKey,
  sourceProblems,
  strength,
  versionHistory,
} from "./dashboardModel.ts";
import type {
  CandidateView,
  DashboardData,
  DashboardRow,
  HistoryEntry,
  RowStatus,
  SourceProblem,
  StatusFilter,
} from "./dashboardModel.ts";
import { PLUGIN } from "../platform/plugin.ts";

let win: Window | undefined;
let unsubscribe: (() => void) | undefined;

const state = {
  status: "attention" as StatusFilter,
  organizationId: "",
  query: "",
  selected: "" as string,
  busy: new Set<string>(),
  message: "",
  showAllProblems: false,
};

// ---- window lifecycle ----

export interface OpenOptions {
  /** Select this tracked item (and show it even if filtered out). */
  select?: { libraryID: number; key: string };
}

export async function openDashboard(opts: OpenOptions = {}): Promise<void> {
  if (opts.select) {
    state.selected = rowKey({
      libraryId: opts.select.libraryID,
      itemKey: opts.select.key,
    });
    state.status = "all";
    state.organizationId = "";
    state.query = "";
  }
  if (isWindowAlive(win)) {
    win!.focus();
    render();
    scrollSelectedIntoView();
    return;
  }
  const w = Zotero.getMainWindow().openDialog(
    `chrome://${PLUGIN.ref}/content/dashboard.xhtml`,
    `${PLUGIN.ref}-dashboard`,
    "chrome,dialog=no,resizable,centerscreen,width=1280,height=820",
  ) as Window | null;
  if (!w) return;
  win = w;
  await new Promise<void>((resolve) =>
    w.addEventListener("load", () => resolve(), { once: true }),
  );
  unsubscribe?.();
  unsubscribe = onUpdatesChanged(() => render());
  w.addEventListener("unload", () => {
    unsubscribe?.();
    unsubscribe = undefined;
    win = undefined;
  });
  w.document.title = getString("dash-title");
  render();
  scrollSelectedIntoView();
}

export function closeDashboard(): void {
  unsubscribe?.();
  unsubscribe = undefined;
  if (isWindowAlive(win)) win!.close();
  win = undefined;
}

/**
 * Open the official page of a tracked guideline (site document, DOI or
 * PubMed, item URL, organization site), as shown in the dashboard.
 */
export function openOfficialPage(item: {
  libraryID: number;
  key: string;
}): void {
  const d = data();
  if (!d) return;
  const row = buildRows(d).find(
    (r) => r.key === rowKey({ libraryId: item.libraryID, itemKey: item.key }),
  );
  if (!row) return;
  const t = row.tracked;
  const ownDoc = d.docs.find(
    (x) =>
      (t.pmid && x.pmid === t.pmid) ||
      (t.doi && x.doi?.toLowerCase() === t.doi.toLowerCase()),
  );
  const url = officialUrl(row, ownDoc);
  if (url) Zotero.launchURL(url);
}

// ---- data ----

function data(): DashboardData | undefined {
  const repo = getCatalogRepository();
  if (!repo?.isReady) return undefined;
  return {
    tracked: repo.listTracked(),
    candidates: repo.listCandidates(),
    docs: repo.listDiscovered(),
    families: repo.listFamilies(),
    versions: repo.listVersions(),
    organizations: CATALOG.organizations,
    organizationCheck: (id) => repo.getOrganizationCheck(id),
  };
}

function fmtDate(iso?: string): string {
  return iso ? new Date(iso).toLocaleString(Zotero.locale) : "—";
}

function fmtDay(iso?: string): string {
  return iso ? new Date(iso).toLocaleDateString(Zotero.locale) : "—";
}

function kindLabel(kind: GuidelineKind | undefined, relation?: string): string {
  if (relation === "correction") return getString("upd-rel-correction");
  if (relation === "retraction") return getString("upd-rel-retraction");
  return getString(`cat-kind-${kind ?? "unknown"}` as any);
}

function selectInZotero(libraryId: number, itemKey: string) {
  const item = Zotero.Items.getByLibraryAndKey(libraryId, itemKey);
  if (!item) {
    state.message = getString("upd-item-missing");
    render();
    return;
  }
  const pane = Zotero.getActiveZoteroPane();
  void pane?.selectItem(item.id);
  Zotero.getMainWindow().focus();
}

function link(doc: Document, text: string, url?: string): HTMLElement {
  if (!url) return el(doc, "span", { text });
  const a = el(doc, "a", { text, title: url });
  return activatable(a, () => Zotero.launchURL(url), { role: "link" });
}

// ---- render ----

function render(): void {
  if (!isWindowAlive(win)) return;
  const doc = win!.document;
  const root = doc.getElementById("zgt-root");
  if (!root) return;
  const tableScroll = root.querySelector(".table-wrap")?.scrollTop ?? 0;
  const detailScroll = root.querySelector(".detail")?.scrollTop ?? 0;
  const focused = currentFocusKey(doc);
  const searchFocused = doc.activeElement?.getAttribute("type") === "search";
  const caret = searchFocused
    ? (doc.activeElement as HTMLInputElement).selectionStart
    : null;

  const d = data();
  if (!d) {
    root.replaceChildren(
      el(doc, "div", {
        class: "empty error",
        text: getString("catalog-storage-not-ready"),
      }),
    );
    return;
  }
  const all = buildRows(d);
  const visible = filterRows(all, state);
  const selected = all.find((r) => r.key === state.selected);

  root.replaceChildren(
    renderHeader(doc, all),
    renderTiles(doc, all),
    renderProblems(doc, sourceProblems(all, d.organizationCheck)),
    renderToolbar(doc, all, visible.length),
    el(doc, "div", { class: "main" }, [
      renderTable(doc, all, visible),
      renderDetail(doc, selected, d),
    ]),
    el(doc, "footer", {}, [
      el(doc, "span", { class: "status", text: state.message }),
    ]),
  );

  const t = root.querySelector(".table-wrap");
  if (t) t.scrollTop = tableScroll;
  const det = root.querySelector(".detail");
  if (det) det.scrollTop = detailScroll;
  restoreFocus(root, focused);
  if (searchFocused) {
    const s = root.querySelector('input[type="search"]') as HTMLInputElement;
    s.focus();
    if (caret !== null) s.setSelectionRange(caret, caret);
  }
}

function scrollSelectedIntoView(): void {
  if (!isWindowAlive(win)) return;
  const tr = win!.document.querySelector("tr.selected");
  tr?.scrollIntoView({ block: "center" });
}

function renderHeader(doc: Document, rows: DashboardRow[]): HTMLElement {
  const c = countRows(rows);
  const meta = getString("dash-meta", {
    args: {
      last: c.lastCheck ? fmtDate(c.lastCheck) : getString("upd-never"),
      ok: c.lastSuccessfulCheck
        ? fmtDate(c.lastSuccessfulCheck)
        : getString("upd-never"),
    },
  });
  const running = isUpdateCheckRunning();
  const check = running
    ? button(doc, getString("upd-cancel"), () => cancelUpdateCheck())
    : button(
        doc,
        getString("upd-check-all"),
        () => {
          void runUpdateCheck();
          render();
        },
        { primary: true, disabled: c.tracked === 0 },
      );
  const pdf = button(
    doc,
    getString("upd-download-pdfs"),
    () => {
      void downloadMissingPdfs(undefined, (s) => {
        state.message = getString("pdf-done", {
          args: {
            added: s.added,
            site: s.bySource.site ?? 0,
            pmc: s.bySource.pmc ?? 0,
            zotero: s.bySource.zotero ?? 0,
            notFound: s.notFound,
            failed: s.failed,
          },
        });
        render();
      });
      render();
    },
    {
      disabled: isPdfDownloadRunning() || c.tracked === 0,
      title: getString("upd-download-pdfs-help"),
    },
  );
  const catalog = button(doc, getString("dash-open-catalog"), () => {
    void openCatalogWindow();
  });
  return el(doc, "header", {}, [
    el(doc, "h1", { text: getString("dash-title") }),
    el(doc, "span", { class: "meta", text: meta }),
    catalog,
    pdf,
    check,
  ]);
}

function statusClass(status: RowStatus): string {
  return status === "current"
    ? "ok"
    : status === "withdrawn" || status === "update-available"
      ? "bad"
      : status === "unknown" ||
          status === "not-checked" ||
          status === "superseded"
        ? "muted"
        : "warn";
}

function statusBadge(doc: Document, status: RowStatus, reasons?: string[]) {
  return el(doc, "span", {
    class: `badge ${statusClass(status)}`,
    text: getString(`upd-status-${status}` as any),
    title: reasons?.join("\n"),
  });
}

function renderTiles(doc: Document, rows: DashboardRow[]): HTMLElement {
  const c = countRows(rows);
  const attention = filterRows(rows, {
    status: "attention",
    organizationId: "",
    query: "",
  }).length;
  const tiles = el(doc, "div", { class: "tiles" });
  const tile = (
    filter: StatusFilter,
    label: string,
    count: number,
    cls: string,
  ) => {
    const t = el(doc, "button", { class: `tile ${cls}` }, [
      el(doc, "span", { class: "count", text: String(count) }),
      el(doc, "span", { class: "label", text: label }),
    ]);
    if (state.status === filter) t.classList.add("active");
    t.setAttribute("aria-pressed", String(state.status === filter));
    focusKey(t, `tile:${filter}`);
    t.addEventListener("click", () => {
      state.status = filter;
      render();
    });
    tiles.appendChild(t);
  };
  tile("all", getString("dash-tile-all"), c.tracked, "neutral");
  tile("attention", getString("upd-filter-attention"), attention, "attention");
  for (const s of ROW_STATUSES)
    if (
      c.byStatus[s] > 0 ||
      s === "update-available" ||
      s === "review-required"
    )
      tile(
        s,
        getString(`upd-status-${s}` as any),
        c.byStatus[s],
        statusClass(s),
      );
  tiles.appendChild(
    el(doc, "div", { class: "pending-note" }, [
      el(doc, "div", {
        text: getString("dash-pending", { args: { count: c.pending } }),
      }),
      el(doc, "div", { class: "auto", text: schedulerStatusText() }),
    ]),
  );
  return tiles;
}

function renderProblems(doc: Document, problems: SourceProblem[]): HTMLElement {
  const box = el(doc, "div", { class: "problems" });
  const serious = problems.filter((p) => p.kind !== "link-only");
  const linkOnly = problems.filter((p) => p.kind === "link-only");
  if (!problems.length) return box;
  box.appendChild(
    el(doc, "strong", { text: getString("dash-problems-title") + " " }),
  );
  const shown = state.showAllProblems ? serious : serious.slice(0, 4);
  for (const p of shown)
    box.appendChild(
      el(doc, "span", {
        class: `problem ${p.kind}`,
        text: getString(`dash-problem-${p.kind}` as any, {
          args: {
            org: p.shortName,
            count: p.affected,
            date: fmtDay(p.lastCheckedAt),
          },
        }),
        title: p.message ?? "",
      }),
    );
  if (serious.length > shown.length) {
    const more = el(doc, "a", {
      text: getString("dash-problems-more", {
        args: { count: serious.length - shown.length },
      }),
    });
    activatable(
      more,
      () => {
        state.showAllProblems = true;
        render();
      },
      { role: "button" },
    );
    box.appendChild(more);
  }
  if (linkOnly.length)
    box.appendChild(
      el(doc, "span", {
        class: "problem link-only",
        text: getString("dash-problem-link-only-list", {
          args: { orgs: linkOnly.map((p) => p.shortName).join(", ") },
        }),
        title: getString("dash-problem-link-only-help"),
      }),
    );
  box.classList.add("visible");
  return box;
}

function renderToolbar(
  doc: Document,
  rows: DashboardRow[],
  shown: number,
): HTMLElement {
  const orgs = organizationOptions(rows);
  const org = dropdown(
    doc,
    [
      { value: "", label: getString("dash-all-orgs") },
      ...orgs.map((o) => ({
        value: o.organization.id,
        label: `${o.organization.shortName} (${o.count})`,
      })),
    ],
    state.organizationId,
    (v) => {
      state.organizationId = v;
      render();
    },
    { title: getString("dash-col-organization") },
  );
  const search = searchBox(doc, getString("dash-search"), state.query);
  let timer: number | undefined;
  search.addEventListener("input", () => {
    if (timer) win!.clearTimeout(timer);
    timer = win!.setTimeout(() => {
      state.query = search.value;
      render();
    }, 200);
  });
  return el(doc, "div", { class: "toolbar" }, [
    org,
    search,
    el(doc, "span", {
      class: "shown",
      text: getString("dash-shown", { args: { shown, total: rows.length } }),
    }),
  ]);
}

// ---- table ----

function renderTable(
  doc: Document,
  all: DashboardRow[],
  rows: DashboardRow[],
): HTMLElement {
  const wrap = el(doc, "div", { class: "table-wrap" });
  if (!all.length) {
    const empty = el(doc, "div", { class: "empty" }, [
      el(doc, "p", { text: getString("upd-empty-none") }),
    ]);
    empty.appendChild(
      button(doc, getString("dash-open-catalog"), () => {
        void openCatalogWindow();
      }),
    );
    wrap.appendChild(empty);
    return wrap;
  }
  if (!rows.length) {
    wrap.appendChild(
      el(doc, "div", {
        class: "empty",
        text: getString(
          state.status === "attention" && !state.query && !state.organizationId
            ? "upd-empty-attention"
            : "upd-empty-filter",
        ),
      }),
    );
    return wrap;
  }
  const table = el(doc, "table", { class: "rows" });
  const head = el(doc, "tr");
  for (const k of [
    "status",
    "guideline",
    "organization",
    "candidate",
    "last-check",
    "last-ok",
    "source",
  ])
    head.appendChild(
      el(doc, "th", { text: getString(`dash-col-${k}` as any) }),
    );
  table.appendChild(el(doc, "thead", {}, [head]));
  const body = el(doc, "tbody");
  for (const r of rows) body.appendChild(renderRow(doc, r));
  table.appendChild(body);
  wrap.appendChild(table);
  return wrap;
}

function renderRow(doc: Document, r: DashboardRow): HTMLElement {
  const t = r.tracked;
  const year = t.date?.match(/\d{4}/)?.[0];
  const guideline = el(doc, "td", { class: "title" }, [
    el(doc, "div", { text: t.title || t.itemKey }),
    el(doc, "div", {
      class: "sub",
      text: [year, r.family?.topic].filter(Boolean).join(" · "),
    }),
  ]);
  const cand = el(doc, "td", { class: "cand" });
  if (r.shown) {
    const c = r.shown.candidate;
    const s = strength(c.confidence);
    cand.append(
      el(doc, "span", {
        class: `score ${c.status === "pending" ? s : "decided"}`,
        text: String(c.confidence),
      }),
      el(doc, "span", {
        text: ` ${r.shown.doc?.publicationDate?.slice(0, 4) ?? ""} ${kindLabel(c.kind, c.relation)}`,
      }),
    );
    if (c.status === "accepted")
      cand.appendChild(
        el(doc, "span", {
          class: "badge ok small",
          text: getString("upd-decided-accepted"),
        }),
      );
    if (r.pending > 1)
      cand.appendChild(
        el(doc, "span", {
          class: "more",
          text: ` +${r.pending - 1}`,
        }),
      );
  } else cand.textContent = "—";
  const tr = el(doc, "tr", {}, [
    el(doc, "td", {}, [statusBadge(doc, r.status, t.statusReasons)]),
    guideline,
    el(doc, "td", {
      class: "org",
      text: r.organizations.map((o) => o.shortName).join(", ") || "—",
    }),
    cand,
    el(doc, "td", { class: "date", text: fmtDay(t.lastCheckedAt) }),
    lastOkCell(
      doc,
      t.lastSuccessfulCheckAt,
      !!t.lastCheckedAt && t.lastCheckedAt !== t.lastSuccessfulCheckAt,
    ),
    el(doc, "td", {
      class: "src",
      text:
        r.sources.map((s) => getString(`dash-source-${s}` as any)).join(", ") ||
        "—",
    }),
  ]);
  const selected = r.key === state.selected;
  if (selected) {
    tr.classList.add("selected");
    tr.setAttribute("aria-current", "true");
  }
  const select = () => {
    state.selected = r.key;
    render();
  };
  // Keyboard: Tab reaches the row, Enter/Space selects it, ↑/↓ move to the
  // neighbouring row, and Enter on the selected row shows it in Zotero
  // (as double-click does).
  tr.tabIndex = 0;
  focusKey(tr, `row:${r.key}`);
  tr.addEventListener("click", select);
  tr.addEventListener("dblclick", () => selectInZotero(t.libraryId, t.itemKey));
  tr.addEventListener("keydown", (ev: KeyboardEvent) => {
    if (ev.key === "Enter" && state.selected === r.key) {
      ev.preventDefault();
      selectInZotero(t.libraryId, t.itemKey);
    } else if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      select();
    } else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      const next = (
        ev.key === "ArrowDown"
          ? tr.nextElementSibling
          : tr.previousElementSibling
      ) as HTMLElement | null;
      if (!next) return;
      ev.preventDefault();
      next.focus();
      next.click();
      // The click re-rendered the table; keep the new row in view.
      (doc.activeElement as HTMLElement | null)?.scrollIntoView({
        block: "nearest",
      });
    }
  });
  return tr;
}

/** Last successful check; when the latest check failed this is marked
 *  with a sign and an explanation, not only with colour. */
function lastOkCell(
  doc: Document,
  at: string | undefined,
  stale: boolean,
): HTMLElement {
  if (!stale) return el(doc, "td", { class: "date", text: fmtDay(at) });
  return el(doc, "td", {
    class: "date stale",
    text: `⚠ ${fmtDay(at)}`,
    title: getString("dash-stale-help"),
  });
}

// ---- detail ----

function section(doc: Document, title: string, children: Node[]): HTMLElement {
  return el(doc, "section", {}, [el(doc, "h3", { text: title }), ...children]);
}

function renderDetail(
  doc: Document,
  r: DashboardRow | undefined,
  d: DashboardData,
): HTMLElement {
  const pane = el(doc, "div", { class: "detail" });
  if (!r) {
    pane.appendChild(
      el(doc, "div", { class: "empty", text: getString("dash-select-hint") }),
    );
    return pane;
  }
  const t = r.tracked;
  const ownDoc = d.docs.find(
    (x) =>
      (t.pmid && x.pmid === t.pmid) ||
      (t.doi && x.doi?.toLowerCase() === t.doi.toLowerCase()),
  );
  const official = officialUrl(r, ownDoc);

  const actions = el(doc, "div", { class: "actions" }, [
    button(doc, getString("dash-show-in-zotero"), () =>
      selectInZotero(t.libraryId, t.itemKey),
    ),
    button(
      doc,
      getString("dash-open-official"),
      () => official && Zotero.launchURL(official),
      { disabled: !official, title: official },
    ),
    button(
      doc,
      getString("upd-check-one"),
      () => {
        const item = Zotero.Items.getByLibraryAndKey(t.libraryId, t.itemKey);
        if (item) void runUpdateCheck([item as Zotero.Item]);
      },
      { disabled: isUpdateCheckRunning() },
    ),
  ]);

  pane.append(
    el(doc, "h2", { text: t.title || t.itemKey }),
    el(doc, "div", {
      class: "sub",
      text: [
        r.organizations.map((o) => o.name).join(", "),
        t.date,
        t.doi ? `doi:${t.doi}` : "",
        t.pmid ? `PMID ${t.pmid}` : "",
      ]
        .filter(Boolean)
        .join(" · "),
    }),
    actions,
  );

  // Status and its evidence.
  const statusBox = el(doc, "div", { class: "status-box" }, [
    statusBadge(doc, r.status),
    el(doc, "span", {
      class: "sub",
      text: getString("dash-checked", {
        args: {
          last: fmtDate(t.lastCheckedAt),
          ok: fmtDate(t.lastSuccessfulCheckAt),
        },
      }),
    }),
  ]);
  const reasons = el(doc, "ul", { class: "reasons" });
  for (const reason of t.statusReasons ?? [])
    reasons.appendChild(el(doc, "li", { text: reason }));
  if (r.status === "not-checked")
    reasons.appendChild(el(doc, "li", { text: getString("upd-not-checked") }));
  pane.appendChild(
    section(doc, getString("dash-sec-status"), [statusBox, reasons]),
  );

  // Candidates.
  const cands = el(doc, "div", { class: "cands" });
  if (!r.candidates.length)
    cands.appendChild(
      el(doc, "div", {
        class: "none",
        text: getString(
          r.status === "not-checked" ? "upd-not-checked" : "upd-no-candidates",
        ),
      }),
    );
  for (const c of r.candidates) cands.appendChild(renderCandidate(doc, c));
  pane.appendChild(
    section(
      doc,
      r.candidates.length
        ? `${getString("dash-sec-candidates")} (${r.candidates.length})`
        : getString("dash-sec-candidates"),
      [cands],
    ),
  );

  // Version history.
  const history = versionHistory(r, d);
  const list = el(doc, "div", { class: "history" });
  if (!history.length)
    list.appendChild(
      el(doc, "div", { class: "none", text: getString("dash-history-empty") }),
    );
  for (const h of history) list.appendChild(renderHistory(doc, h, r));
  const zItems = history
    .filter((h) => h.zotero)
    .map((h) => zoteroItem(h.zotero!.libraryId, h.zotero!.itemKey))
    .filter((x): x is Zotero.Item => !!x);
  const replaced = history
    .filter(
      (h) =>
        h.zotero &&
        (h.superseded || (h.role === "this" && r.status === "superseded")),
    )
    .map((h) => zoteroItem(h.zotero!.libraryId, h.zotero!.itemKey))
    .filter((x): x is Zotero.Item => !!x);
  const historyActions = el(doc, "div", { class: "actions" }, [
    button(
      doc,
      getString("dash-link-family"),
      () => void linkFamily(zItems, win),
      {
        disabled: zItems.length < 2,
        title: getString("dash-link-family-help"),
      },
    ),
    button(
      doc,
      getString("dash-archive-old"),
      () => void archiveItems(replaced, win),
      {
        disabled: !replaced.length,
        title: getString("dash-archive-old-help"),
      },
    ),
  ]);
  pane.appendChild(
    section(doc, getString("dash-sec-history"), [
      el(doc, "div", {
        class: "sub",
        text: r.family
          ? getString("dash-family", {
              args: {
                topic: r.family.topic,
                org:
                  r.organizations.find((o) => o.id === r.family!.organizationId)
                    ?.shortName ?? r.family.organizationId,
              },
            })
          : getString("dash-no-family"),
      }),
      list,
      historyActions,
    ]),
  );

  // Where the information comes from.
  const src = el(doc, "ul", { class: "reasons" });
  for (const o of r.organizations) {
    const check = d.organizationCheck(o.id);
    src.appendChild(
      el(doc, "li", {
        text: getString("dash-source-line", {
          args: {
            org: o.shortName,
            method: getString(
              `dash-source-${o.status !== "configured" ? "link-only" : o.method === "site" ? "site" : "pubmed"}` as any,
            ),
            date: fmtDate(check?.lastCheckedAt),
            state: getString(
              !check
                ? "dash-check-never"
                : check.error || !check.lastSuccessfulCheckAt
                  ? "dash-check-failed"
                  : check.complete
                    ? "dash-check-ok"
                    : "dash-check-incomplete",
            ),
          },
        }),
        title: check?.error ?? check?.warnings.join("\n") ?? "",
      }),
    );
  }
  if (!r.organizations.length)
    src.appendChild(el(doc, "li", { text: getString("dash-no-org") }));
  pane.appendChild(section(doc, getString("dash-sec-sources"), [src]));
  return pane;
}

function renderCandidate(doc: Document, v: CandidateView): HTMLElement {
  const c = v.candidate;
  const d = v.doc;
  const s = strength(c.confidence);
  const url = d ? documentUrl(d) : undefined;
  const head = el(doc, "div", { class: "cand-head" }, [
    el(doc, "span", {
      class: `score ${s}`,
      text: String(c.confidence),
      title: getString(`upd-strength-${s}` as any),
    }),
    el(doc, "span", {
      class: "year",
      text: d?.publicationDate?.slice(0, 4) ?? "",
    }),
    el(doc, "span", { class: "kind", text: kindLabel(c.kind, c.relation) }),
    link(doc, d?.title ?? c.documentId ?? c.candidateVersionId, url),
  ]);
  const box = el(doc, "div", { class: `cand-box ${c.status}` }, [head]);
  if (d?.journal || c.reasons.length)
    box.appendChild(
      el(doc, "div", {
        class: "sub",
        text: [d?.journal, ...c.reasons].filter(Boolean).join(" · "),
      }),
    );

  // Score breakdown (§9 weights).
  const lines = evidenceLines(c);
  if (lines.length) {
    const grid = el(doc, "div", { class: "evidence" });
    for (const l of lines) {
      const bar = el(doc, "span", { class: "bar" }, [
        el(doc, "span", { class: "fill" }),
      ]);
      (bar.firstChild as HTMLElement).style.width =
        `${Math.round(l.value * 100)}%`;
      grid.append(
        el(doc, "span", {
          class: "ev-label",
          text: getString(`dash-ev-${l.key}` as any),
        }),
        bar,
        el(doc, "span", {
          class: "ev-val",
          text: `${Math.round(l.value * 100)}% × ${Math.round(l.weight * 100)}`,
        }),
      );
    }
    box.appendChild(grid);
  }
  // Source evidence of the candidate document.
  for (const e of d?.evidence ?? [])
    box.appendChild(
      el(doc, "div", { class: "sub" }, [
        el(doc, "span", {
          text:
            getString("dash-evidence-source", {
              args: { provider: e.providerId, date: fmtDay(e.retrievedAt) },
            }) + " ",
        }),
        link(doc, e.url, e.url),
      ]),
    );

  const busy = state.busy.has(c.id);
  const actions = el(doc, "div", { class: "actions" });
  if (c.status === "pending") {
    actions.append(
      button(doc, getString("upd-accept"), () => void accept(c), {
        primary: true,
        disabled: busy,
        title: getString("upd-accept-help"),
      }),
      button(doc, getString("upd-reject"), () => void act(c, rejectCandidate), {
        disabled: busy,
      }),
    );
  } else {
    actions.append(
      el(doc, "span", {
        class: `badge ${c.status === "accepted" ? "ok" : "muted"}`,
        text: getString(`upd-decided-${c.status}` as any),
      }),
    );
    if (c.decidedAt)
      actions.appendChild(
        el(doc, "span", { class: "sub", text: fmtDay(c.decidedAt) }),
      );
    actions.appendChild(
      button(doc, getString("upd-undo"), () => void act(c, resetCandidate), {
        disabled: busy,
        title: getString("upd-undo-help"),
      }),
    );
  }
  box.appendChild(actions);
  return box;
}

function zoteroItem(
  libraryId: number,
  itemKey: string,
): Zotero.Item | undefined {
  const it = Zotero.Items.getByLibraryAndKey(libraryId, itemKey);
  return it && !it.deleted ? (it as Zotero.Item) : undefined;
}

async function compareWith(r: DashboardRow, other: Zotero.Item) {
  const own = zoteroItem(r.tracked.libraryId, r.tracked.itemKey);
  if (!own) return;
  const res = await compareItems(own, other);
  if (res) await openComparison(res);
}

function renderHistory(
  doc: Document,
  h: HistoryEntry,
  r: DashboardRow,
): HTMLElement {
  const badges: HTMLElement[] = [
    el(doc, "span", {
      class: `badge small role-${h.role}`,
      text: getString(`dash-role-${h.role}` as any),
    }),
  ];
  if (h.superseded)
    badges.push(
      el(doc, "span", {
        class: "badge small muted",
        text: getString("upd-status-superseded"),
      }),
    );
  if (h.partial)
    badges.push(
      el(doc, "span", {
        class: "badge small warn",
        text: getString("dash-partial"),
      }),
    );
  const title = link(doc, h.title, documentUrl({ ...h }));
  const row = el(doc, "div", { class: `hist role-${h.role}` }, [
    el(doc, "span", { class: "year", text: h.date?.slice(0, 4) ?? "—" }),
    el(doc, "span", { class: "kind", text: kindLabel(h.kind) }),
    el(doc, "span", { class: "htitle" }, [title, ...badges]),
  ]);
  if (h.zotero) {
    const z = h.zotero;
    const open = el(doc, "a", {
      class: "zlink",
      text: getString("dash-in-zotero"),
    });
    activatable(open, () => selectInZotero(z.libraryId, z.itemKey), {
      role: "link",
    });
    const other =
      h.role !== "this" ? zoteroItem(z.libraryId, z.itemKey) : undefined;
    const cell = el(doc, "span", { class: "zlinks" }, [open]);
    if (other) {
      const cmp = el(doc, "a", {
        class: "zlink",
        text: getString("dash-compare"),
        title: getString("dash-compare-help"),
      });
      activatable(
        cmp,
        () => {
          if (!isComparisonRunning()) void compareWith(r, other);
        },
        { role: "link" },
      );
      cell.appendChild(cmp);
    }
    row.appendChild(cell);
  }
  return row;
}

// ---- actions ----

async function act(
  c: UpdateCandidate,
  fn: (c: UpdateCandidate) => Promise<void>,
) {
  state.busy.add(c.id);
  render();
  try {
    await fn(c);
  } catch (e) {
    state.message = getString("error-generic", {
      args: { message: String(e) },
    });
  } finally {
    state.busy.delete(c.id);
    render();
  }
}

async function accept(c: UpdateCandidate) {
  const ok = Services.prompt.confirm(
    win as unknown as mozIDOMWindowProxy,
    getString("upd-accept-confirm-title"),
    getString("upd-accept-confirm-body", {
      args: { kind: kindLabel(c.kind, c.relation) },
    }),
  );
  if (!ok) return;
  state.busy.add(c.id);
  state.message = getString("upd-accepting");
  render();
  try {
    const r = await acceptCandidate(c);
    state.message = r.ok
      ? getString("upd-accepted", {
          args: {
            imported: r.imported ? 1 : 0,
            pdf: r.pdf === "added" ? 1 : 0,
          },
        })
      : getString("error-generic", { args: { message: r.error } });
  } catch (e) {
    state.message = getString("error-generic", {
      args: { message: String(e) },
    });
  } finally {
    state.busy.delete(c.id);
    render();
  }
}
