/**
 * Catalog browser window: specialty → group (international / Turkey) →
 * organization → guideline list, with import of selected documents.
 */
import { CATALOG } from "../catalog/catalogData.ts";
import {
  activatable,
  currentFocusKey,
  dropdown,
  el,
  focusKey,
  restoreFocus,
  searchBox,
} from "./dom.ts";
import type { Organization } from "../catalog/types.ts";
import type { DiscoveredDocument, GuidelineKind } from "../core/models.ts";
import { getString } from "../platform/l10n.ts";
import { isWindowAlive } from "../platform/windows.ts";
import {
  ALL_SPECIALTIES,
  DEFAULT_FILTER,
  buildView,
  orderedSpecialties,
  specialtyCounts,
  year,
} from "./catalogModel.ts";
import type { CatalogFilter } from "./catalogModel.ts";
import { LibraryIndex } from "../zotero/libraryIndex.ts";
import { importDocuments } from "../services/importService.ts";
import { pdfDeps } from "../services/pdfService.ts";
import {
  COLLECTION_MODES,
  collectionPath,
  isCollectionMode,
} from "../catalog/collectionPath.ts";
import type { CollectionMode } from "../catalog/collectionPath.ts";
import { CollectionResolver } from "../zotero/collectionManager.ts";
import { getPref, setPref } from "../platform/prefs.ts";
import type { ImportOutcome } from "../services/importService.ts";
import {
  getCatalogRepository,
  isCatalogUpdateRunning,
  onCatalogUpdated,
  runCatalogUpdate,
} from "../services/catalogService.ts";
import { PLUGIN, log } from "../platform/plugin.ts";

const KINDS: Array<GuidelineKind | "all"> = [
  "all",
  "full-guideline",
  "focused-update",
  "executive-summary",
  "consensus",
  "supplement",
  "corrigendum",
  "draft",
  "unknown",
];

let win: Window | undefined;
let unsubscribe: (() => void) | undefined;

interface State {
  filter: CatalogFilter;
  selected: Set<string>;
  index?: LibraryIndex;
  importing: boolean;
  cancel?: { cancelled: boolean };
  outcomes: Map<string, ImportOutcome>;
  status: string;
  findPdf: boolean;
}

const state: State = {
  filter: { ...DEFAULT_FILTER },
  selected: new Set(),
  importing: false,
  outcomes: new Map(),
  status: "",
  findPdf: getPref("downloadPdf") !== false,
};

function collectionRootLabel(): string {
  const v = String(getPref("collectionRootName") ?? "").trim();
  return v || (isTurkish() ? "Kılavuzlar" : "Clinical Guidelines");
}

function isTurkish(): boolean {
  return String(Zotero.locale ?? "")
    .toLowerCase()
    .startsWith("tr");
}

function specialtyName(id: string): string {
  if (id === ALL_SPECIALTIES) return getString("cat-all-specialties");
  const s = CATALOG.specialties.find((x) => x.id === id);
  if (!s) return id;
  return isTurkish() ? s.name.tr : s.name.en;
}

function kindLabel(kind: GuidelineKind | "all"): string {
  return getString(`cat-kind-${kind}` as any);
}

export async function openCatalogWindow(): Promise<void> {
  if (isWindowAlive(win)) {
    win!.focus();
    return;
  }
  const main = Zotero.getMainWindow();
  const w = main.openDialog(
    `chrome://${PLUGIN.ref}/content/catalog.xhtml`,
    `${PLUGIN.ref}-catalog`,
    "chrome,dialog=no,resizable,centerscreen,width=1200,height=780",
  ) as Window | null;
  if (!w) return;
  win = w;
  await new Promise<void>((resolve) =>
    w.addEventListener("load", () => resolve(), { once: true }),
  );
  unsubscribe?.();
  unsubscribe = onCatalogUpdated(() => refreshCatalogWindow());
  w.addEventListener("unload", () => {
    if (state.cancel) state.cancel.cancelled = true;
    unsubscribe?.();
    unsubscribe = undefined;
  });
  w.document.title = getString("cat-window-title");
  state.selected.clear();
  state.outcomes.clear();
  state.status = getString("cat-status-loading-library");
  render();
  try {
    state.index = await LibraryIndex.build(Zotero.Libraries.userLibraryID);
    state.status = "";
  } catch (e) {
    log("library index failed", e);
    state.status = getString("cat-status-library-failed");
  }
  render();
}

export function closeCatalogWindow(): void {
  if (state.cancel) state.cancel.cancelled = true;
  unsubscribe?.();
  unsubscribe = undefined;
  if (isWindowAlive(win)) win!.close();
  win = undefined;
}

/** Re-render if the window is open (e.g. after a catalog update). */
export function refreshCatalogWindow(): void {
  if (isWindowAlive(win)) render();
}

function documents(): DiscoveredDocument[] {
  const repo = getCatalogRepository();
  return repo?.isReady ? repo.listDiscovered() : [];
}

function render(): void {
  if (!isWindowAlive(win)) return;
  const doc = win!.document;
  const root = doc.getElementById("zgt-root");
  if (!root) return;
  // Keep the list scroll position across re-renders.
  const oldList = root.querySelector(".list");
  const scrollTop = oldList ? oldList.scrollTop : 0;
  const focused = currentFocusKey(doc);
  const focusedSearch = doc.activeElement?.getAttribute("type") === "search";
  const caret = focusedSearch
    ? (doc.activeElement as HTMLInputElement).selectionStart
    : null;

  const docs = documents();
  const view = buildView(CATALOG, docs, state.filter);
  root.replaceChildren(
    renderHeader(doc, docs),
    renderToolbar(doc),
    renderSidebar(doc, docs),
    renderMain(doc, view.organizations, view.documents),
    renderFooter(doc, view.documents),
  );
  const list = root.querySelector(".list");
  if (list) list.scrollTop = scrollTop;
  restoreFocus(root, focused);
  if (focusedSearch) {
    const s = root.querySelector('input[type="search"]') as HTMLInputElement;
    s.focus();
    if (caret !== null) s.setSelectionRange(caret, caret);
  }
}

function lastUpdate(): string | undefined {
  const repo = getCatalogRepository();
  if (!repo?.isReady) return undefined;
  const times = CATALOG.organizations
    .map((o) => repo.getOrganizationCheck(o.id)?.lastCheckedAt)
    .filter((x): x is string => !!x)
    .sort();
  return times.at(-1);
}

function renderHeader(doc: Document, docs: DiscoveredDocument[]): HTMLElement {
  const last = lastUpdate();
  const guidelines = docs.filter(
    (d) => d.relevance === "guideline" && d.kind !== "corrigendum",
  ).length;
  const meta = last
    ? getString("cat-meta", {
        args: {
          date: new Date(last).toLocaleString(Zotero.locale),
          count: guidelines,
        },
      })
    : getString("cat-meta-never");
  const update = el(doc, "button", {
    text: isCatalogUpdateRunning()
      ? getString("cat-updating")
      : getString("cat-update"),
  });
  update.disabled = isCatalogUpdateRunning() || state.importing;
  update.addEventListener("click", () => {
    void runCatalogUpdate();
    render();
  });
  return el(doc, "header", {}, [
    el(doc, "h1", { text: getString("cat-window-title") }),
    el(doc, "span", { class: "meta", text: meta }),
    update,
  ]);
}

function renderToolbar(doc: Document): HTMLElement {
  const tabs = el(doc, "div", { class: "tabs" });
  for (const g of ["int", "tr"] as const) {
    const b = focusKey(
      el(doc, "button", { text: getString(`cat-group-${g}`) }),
      `group:${g}`,
    );
    if (state.filter.group === g) b.classList.add("active");
    b.setAttribute("aria-pressed", String(state.filter.group === g));
    b.addEventListener("click", () => {
      state.filter = { ...state.filter, group: g, organizationId: undefined };
      render();
    });
    tabs.appendChild(b);
  }

  const search = searchBox(doc, getString("cat-search"), state.filter.query);
  let timer: number | undefined;
  search.addEventListener("input", () => {
    if (timer) win!.clearTimeout(timer);
    timer = win!.setTimeout(() => {
      state.filter = { ...state.filter, query: search.value };
      render();
    }, 200);
  });

  const kind = dropdown(
    doc,
    KINDS.map((k) => ({ value: k, label: kindLabel(k) })),
    state.filter.kind,
    (v) => {
      state.filter = { ...state.filter, kind: v as CatalogFilter["kind"] };
      render();
    },
    { title: getString("cat-col-kind") },
  );

  const check = (key: "showRelated" | "showCorrections", label: string) => {
    const box = focusKey(el(doc, "input"), `check:${key}`);
    box.type = "checkbox";
    box.checked = state.filter[key];
    box.addEventListener("change", () => {
      state.filter = { ...state.filter, [key]: box.checked };
      render();
    });
    return el(doc, "label", {}, [box, doc.createTextNode(" " + label)]);
  };

  return el(doc, "div", { class: "toolbar" }, [
    tabs,
    search,
    kind,
    check("showRelated", getString("cat-show-related")),
    check("showCorrections", getString("cat-show-corrections")),
  ]);
}

function renderSidebar(doc: Document, docs: DiscoveredDocument[]): HTMLElement {
  const counts = specialtyCounts(CATALOG, docs, state.filter.group);
  const aside = el(doc, "aside");
  const items = [
    { id: ALL_SPECIALTIES, depth: 0 },
    ...orderedSpecialties(CATALOG),
  ];
  for (const { id, depth } of items) {
    const row = el(doc, "div", { class: `spec depth${depth}` }, [
      el(doc, "span", { text: specialtyName(id) }),
      el(doc, "span", { class: "count", text: String(counts.get(id) ?? 0) }),
    ]);
    const active = state.filter.specialtyId === id;
    if (active) row.classList.add("active");
    activatable(
      row,
      () => {
        state.filter = {
          ...state.filter,
          specialtyId: id,
          organizationId: undefined,
        };
        render();
      },
      { key: `spec:${id}`, pressed: active },
    );
    aside.appendChild(row);
  }
  return aside;
}

function renderMain(
  doc: Document,
  orgs: Array<{ org: Organization; count: number }>,
  list: DiscoveredDocument[],
): HTMLElement {
  const chips = el(doc, "div", { class: "chips" });
  const all = el(doc, "button", {
    class: "chip",
    text: getString("cat-all-orgs"),
  });
  if (!state.filter.organizationId) all.classList.add("active");
  all.setAttribute("aria-pressed", String(!state.filter.organizationId));
  focusKey(all, "org:");
  all.addEventListener("click", () => {
    state.filter = { ...state.filter, organizationId: undefined };
    render();
  });
  chips.appendChild(all);
  for (const { org, count } of orgs) {
    const planned = org.status !== "configured";
    const chip = el(doc, "button", {
      class: "chip",
      text: planned ? org.shortName : `${org.shortName} (${count})`,
      title: planned
        ? `${org.name} — ${getString("cat-org-planned")}`
        : org.name,
    });
    if (planned) chip.classList.add("planned");
    const active = state.filter.organizationId === org.id;
    if (active) chip.classList.add("active");
    chip.setAttribute("aria-pressed", String(active));
    focusKey(chip, `org:${org.id}`);
    chip.addEventListener("click", () => {
      state.filter = { ...state.filter, organizationId: org.id };
      render();
    });
    chips.appendChild(chip);
  }

  const container = el(doc, "div", { class: "list" });
  if (list.length === 0) {
    container.appendChild(renderEmpty(doc, orgs));
  } else {
    container.appendChild(renderTable(doc, list));
  }
  return el(doc, "main", {}, [chips, container]);
}

function renderEmpty(
  doc: Document,
  orgs: Array<{ org: Organization; count: number }>,
): HTMLElement {
  const selected = orgs.find((o) => o.org.id === state.filter.organizationId);
  const anyConfigured = orgs.some((o) => o.org.status === "configured");
  let key = "cat-empty-filter";
  if (documents().length === 0) key = "cat-empty-never";
  else if (selected && selected.org.status !== "configured")
    key = "cat-empty-planned-org";
  else if (!anyConfigured)
    key = state.filter.group === "tr" ? "cat-empty-tr" : "cat-empty-planned";
  return el(doc, "div", { class: "empty", text: getString(key as any) });
}

function statusBadge(doc: Document, d: DiscoveredDocument): HTMLElement {
  const outcome = state.outcomes.get(d.id);
  if (outcome?.status === "failed")
    return el(doc, "span", {
      class: "badge bad",
      text: getString("cat-badge-failed"),
      title: outcome.error,
    });
  if (outcome?.status === "exists" && outcome.collection === "added")
    return el(doc, "span", {
      class: "badge ok",
      text: getString("cat-badge-filed"),
    });
  if (outcome?.status === "imported") {
    const pdf =
      outcome.pdf === "added"
        ? getString("cat-badge-pdf")
        : outcome.pdf === "skipped"
          ? ""
          : getString("cat-badge-no-pdf");
    return el(doc, "span", {
      class: "badge ok",
      text: `${getString("cat-badge-imported")}${pdf ? " · " + pdf : ""}`,
    });
  }
  if (d.publicationStatus === "withdrawn")
    return el(doc, "span", {
      class: "badge bad",
      text: getString("cat-badge-withdrawn"),
    });
  if (state.index?.find(d) !== undefined)
    return el(doc, "span", {
      class: "badge ok",
      text: getString("cat-badge-in-library"),
    });
  if (d.relevance !== "guideline")
    return el(doc, "span", {
      class: "badge warn",
      text: getString("cat-badge-related"),
      title: d.classificationReasons.join("; "),
    });
  return el(doc, "span");
}

function collectionMode(): CollectionMode {
  const v = getPref("collectionMode");
  return isCollectionMode(v) ? v : "tree";
}

/** New documents, or (when filing into a collection) ones already in the library. */
function isSelectable(d: DiscoveredDocument): boolean {
  if (state.outcomes.has(d.id)) return false;
  return state.index?.find(d) === undefined || collectionMode() !== "none";
}

function pathFor(d: DiscoveredDocument): string[] | undefined {
  return collectionPath(CATALOG, d.organizationIds, {
    mode: collectionMode(),
    rootName: String(getPref("collectionRootName") ?? ""),
    lang: isTurkish() ? "tr" : "en",
    selectedSpecialtyId:
      state.filter.specialtyId === ALL_SPECIALTIES
        ? undefined
        : state.filter.specialtyId,
    preferredOrganizationId: state.filter.organizationId,
  });
}

/** "goldcopd.org · PDF" for a website document. */
function siteLabel(d: DiscoveredDocument): string {
  let host: string;
  try {
    host = new URL(d.url!).host.replace(/^www\./, "");
  } catch {
    host = d.url!;
  }
  return d.pdfUrl
    ? `${host} · ${getString("cat-site-pdf")}`
    : `${host} · ${getString("cat-site-link")}`;
}

function openUrl(url: string) {
  Zotero.launchURL(url);
}

function renderTable(doc: Document, list: DiscoveredDocument[]): HTMLElement {
  const table = el(doc, "table");
  const selectable = list.filter(isSelectable);
  const allBox = el(doc, "input");
  allBox.type = "checkbox";
  allBox.title = getString("cat-select-all");
  allBox.setAttribute("aria-label", allBox.title);
  focusKey(allBox, "select-all");
  allBox.checked =
    selectable.length > 0 && selectable.every((d) => state.selected.has(d.id));
  allBox.disabled = state.importing || selectable.length === 0;
  allBox.addEventListener("change", () => {
    for (const d of selectable)
      if (allBox.checked) state.selected.add(d.id);
      else state.selected.delete(d.id);
    render();
  });
  const head = el(doc, "tr", {}, [
    el(doc, "th", {}, [allBox]),
    el(doc, "th", { text: getString("cat-col-year") }),
    el(doc, "th", { text: getString("cat-col-org") }),
    el(doc, "th", { text: getString("cat-col-title") }),
    el(doc, "th", { text: getString("cat-col-kind") }),
    el(doc, "th", { text: getString("cat-col-status") }),
  ]);
  table.appendChild(el(doc, "thead", {}, [head]));

  const orgName = new Map(
    CATALOG.organizations.map((o) => [o.id, o.shortName]),
  );
  const body = el(doc, "tbody");
  for (const d of list) {
    const box = focusKey(el(doc, "input"), `doc:${d.id}`);
    box.type = "checkbox";
    box.setAttribute("aria-label", d.title);
    box.disabled = state.importing || !isSelectable(d);
    box.checked = state.selected.has(d.id) && !box.disabled;
    box.addEventListener("change", () => {
      if (box.checked) state.selected.add(d.id);
      else state.selected.delete(d.id);
      renderFooterOnly();
    });

    const link = el(doc, "a", { text: d.title });
    const url = d.pmid
      ? `https://pubmed.ncbi.nlm.nih.gov/${d.pmid}/`
      : d.doi
        ? `https://doi.org/${d.doi}`
        : d.url;
    if (url) {
      link.title = url;
      activatable(link, () => openUrl(url), { role: "link" });
    }
    const sub = [
      d.journal,
      d.doi ? `doi:${d.doi}` : "",
      d.url && !d.doi && !d.pmid ? siteLabel(d) : "",
    ]
      .filter(Boolean)
      .join(" · ");

    body.appendChild(
      el(doc, "tr", {}, [
        el(doc, "td", {}, [box]),
        el(doc, "td", { class: "year", text: year(d) }),
        el(doc, "td", {
          class: "org",
          text: d.organizationIds.map((id) => orgName.get(id) ?? id).join(", "),
        }),
        el(doc, "td", { class: "title" }, [
          link,
          el(doc, "div", { class: "sub", text: sub }),
        ]),
        el(doc, "td", { class: "kind", text: kindLabel(d.kind) }),
        el(doc, "td", {}, [statusBadge(doc, d)]),
      ]),
    );
  }
  table.appendChild(body);
  return table;
}

function renderFooter(doc: Document, list: DiscoveredDocument[]): HTMLElement {
  const footer = el(doc, "footer");
  fillFooter(doc, footer, list);
  return footer;
}

function renderFooterOnly(): void {
  if (!isWindowAlive(win)) return;
  const doc = win!.document;
  const footer = doc.querySelector("footer");
  if (!footer) return;
  const docs = documents();
  fillFooter(
    doc,
    footer as HTMLElement,
    buildView(CATALOG, docs, state.filter).documents,
  );
  const all = doc.querySelector("thead input") as HTMLInputElement | null;
  if (all) {
    const selectable = buildView(CATALOG, docs, state.filter).documents.filter(
      isSelectable,
    );
    all.checked =
      selectable.length > 0 &&
      selectable.every((d) => state.selected.has(d.id));
  }
}

function fillFooter(
  doc: Document,
  footer: HTMLElement,
  list: DiscoveredDocument[],
): void {
  const visible = new Set(list.map((d) => d.id));
  const count = [...state.selected].filter((id) => visible.has(id)).length;
  const status = el(doc, "span", {
    class: "status",
    text:
      state.status ||
      getString("cat-footer-count", { args: { shown: list.length } }),
  });
  const pdf = el(doc, "input");
  pdf.type = "checkbox";
  pdf.checked = state.findPdf;
  pdf.disabled = state.importing;
  pdf.addEventListener("change", () => {
    state.findPdf = pdf.checked;
    setPref("downloadPdf", pdf.checked);
  });
  const pdfLabel = el(doc, "label", { title: getString("cat-find-pdf-help") }, [
    pdf,
    doc.createTextNode(" " + getString("cat-find-pdf")),
  ]);

  // Keep the collection menulist across footer refreshes: recreating it
  // (on every checkbox click) while its popup closes leaves ghost items.
  const kept = footer.querySelector(":scope > .zgt-dropdown");
  if (kept) {
    if (state.importing) kept.setAttribute("disabled", "true");
    else kept.removeAttribute("disabled");
  }
  const mode =
    kept ??
    dropdown(
      doc,
      COLLECTION_MODES.map((m) => ({
        value: m,
        label: getString(`cat-collection-${m}` as any, {
          args: { root: collectionRootLabel() },
        }),
      })),
      collectionMode(),
      (v) => {
        setPref("collectionMode", v);
        render();
      },
      { title: getString("cat-collection-help"), disabled: state.importing },
    );

  const action = el(doc, "button", { class: "primary" });
  if (state.importing) {
    action.textContent = getString("cat-cancel-import");
    action.addEventListener("click", () => {
      if (state.cancel) state.cancel.cancelled = true;
    });
  } else {
    action.textContent = getString("cat-import", { args: { count } });
    action.disabled = count === 0 || !state.index;
    action.addEventListener("click", () => void runImport(list));
  }
  if (kept) {
    for (const c of [...footer.children]) if (c !== kept) c.remove();
    footer.insertBefore(status, kept);
    footer.append(pdfLabel, action);
  } else footer.replaceChildren(status, mode, pdfLabel, action);
}

async function runImport(list: DiscoveredDocument[]): Promise<void> {
  if (state.importing || !state.index) return;
  const visible = new Set(list.map((d) => d.id));
  const docs = documents().filter(
    (d) => state.selected.has(d.id) && visible.has(d.id),
  );
  if (!docs.length) return;
  const index = state.index;
  const fresh = docs.filter((d) => index.find(d) === undefined).length;
  const existing = docs.length - fresh;
  const example = pathFor(docs[0]);
  const ok = Services.prompt.confirm(
    win as unknown as mozIDOMWindowProxy,
    getString("cat-import-confirm-title"),
    getString("cat-import-confirm-body2", {
      args: {
        fresh,
        existing,
        pdf: state.findPdf ? 1 : 0,
        collection: example ? example.join(" / ") : "",
        hasCollection: example ? 1 : 0,
      },
    }),
  );
  if (!ok) return;
  const resolver = new CollectionResolver(Zotero.Libraries.userLibraryID);
  const mode = collectionMode();
  state.importing = true;
  state.cancel = { cancelled: false };
  render();
  try {
    const results = await importDocuments(
      docs,
      state.index,
      getCatalogRepository(),
      {
        libraryID: Zotero.Libraries.userLibraryID,
        findPdf: state.findPdf,
        pdf: pdfDeps(),
        fileExisting: mode !== "none",
        institutionFor: (d) =>
          CATALOG.organizations.find((o) => o.id === d.organizationIds[0])
            ?.name,
        collectionFor: async (d) => {
          const path = pathFor(d);
          return path ? resolver.ensure(path) : undefined;
        },
        signal: state.cancel,
        onProgress: (done, total, d) => {
          state.status = getString("cat-import-progress", {
            args: { done, total, title: d.title.slice(0, 80) },
          });
          renderFooterOnly();
        },
      },
    );
    let imported = 0;
    let failed = 0;
    let exists = 0;
    let filed = 0;
    for (const [id, r] of results) {
      state.outcomes.set(id, r);
      state.selected.delete(id);
      if (r.status === "imported") imported++;
      else if (r.status === "failed") failed++;
      else {
        exists++;
        if (r.collection === "added") filed++;
      }
    }
    state.status = getString("cat-import-done2", {
      args: {
        imported,
        failed,
        exists,
        filed,
        created: resolver.created.length,
        skipped: docs.length - results.size,
      },
    });
  } catch (e) {
    state.status = getString("error-generic", { args: { message: String(e) } });
  } finally {
    state.importing = false;
    state.cancel = undefined;
    render();
  }
}
