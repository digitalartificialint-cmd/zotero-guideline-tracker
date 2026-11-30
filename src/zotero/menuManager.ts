import { getLocaleID } from "../utils/locale";
import {
  isItemTracked,
  isTrackingEnabled,
  trackItem,
  untrackItem,
} from "../services/trackingService.ts";
import { openCatalogWindow } from "../ui/catalogWindow.ts";
import { openDashboard, openOfficialPage } from "../ui/dashboard.ts";
import { openComparison } from "../ui/comparison.ts";
import {
  comparisonPartners,
  compareItems,
  isComparisonRunning,
} from "../services/comparisonService.ts";
import { getString } from "../utils/locale";
import {
  cancelUpdateCheck,
  isUpdateCheckRunning,
  runUpdateCheck,
} from "../services/updateActions.ts";
import {
  cancelPdfDownload,
  downloadMissingPdfs,
  isPdfDownloadRunning,
} from "../services/pdfService.ts";
import {
  cancelCatalogUpdate,
  isCatalogUpdateRunning,
  runCatalogUpdate,
} from "../services/catalogService.ts";

const registered: string[] = [];

/** Phase 1: actions apply to exactly one regular item. */
function singleRegularItem(items?: Zotero.Item[]): Zotero.Item | undefined {
  if (!items || items.length !== 1) return undefined;
  const item = items[0];
  return item.isRegularItem() && !item.deleted ? item : undefined;
}

function regularItems(items?: Zotero.Item[]): Zotero.Item[] {
  return (items ?? []).filter((i) => i.isRegularItem() && !i.deleted);
}

function hasAnyPdf(item: Zotero.Item): boolean {
  return item.getAttachments(false).some((id) => {
    const a = Zotero.Items.get(id) as Zotero.Item | undefined;
    return !!a && !a.deleted && a.isPDFAttachment();
  });
}

/** Two selected items with PDFs, or one item and its other versions. */
function compareTargets(items?: Zotero.Item[]): Zotero.Item[] | undefined {
  const regular = regularItems(items);
  if (regular.length === 2 && regular.every(hasAnyPdf)) return regular;
  if (regular.length === 1 && hasAnyPdf(regular[0])) {
    const partners = comparisonPartners(regular[0]);
    if (partners.length) return [regular[0], ...partners];
  }
  return undefined;
}

function itemLabel(item: Zotero.Item): string {
  const date = String(item.getField("date") ?? "").slice(0, 10);
  const title = String(item.getField("title") ?? "");
  return `${date ? `${date} — ` : ""}${title.slice(0, 110)}`;
}

async function compareFromMenu(items?: Zotero.Item[]): Promise<void> {
  const t = compareTargets(items);
  if (!t) return;
  const a = t[0];
  let b = t[1];
  if (t.length > 2) {
    const others = t.slice(1);
    const chosen = { value: 0 };
    const ok = Services.prompt.select(
      Zotero.getMainWindow() as any,
      getString("cmp-choose-title"),
      getString("cmp-choose-body"),
      others.map(itemLabel),
      chosen,
    );
    if (!ok) return;
    b = others[chosen.value];
  }
  const r = await compareItems(a, b);
  if (r) await openComparison(r);
}

export function registerItemMenu(): void {
  const icon = `chrome://${addon.data.config.addonRef}/content/icons/favicon@0.5x.png`;
  const id = Zotero.MenuManager.registerMenu({
    menuID: `${addon.data.config.addonRef}-item-menu`,
    pluginID: addon.data.config.addonID,
    target: "main/library/item",
    // No separators here: Zotero 8 refuses top-level separators for this
    // target (it adds its own before plugin menus) and drops the whole menu.
    menus: [
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-track"),
        icon,
        onShowing: (_e, ctx) => {
          const item = singleRegularItem(ctx.items);
          ctx.setVisible(!!item && !isItemTracked(item));
          ctx.setEnabled(isTrackingEnabled());
        },
        onCommand: (_e, ctx) => void trackItem(singleRegularItem(ctx.items)),
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-untrack"),
        icon,
        onShowing: (_e, ctx) => {
          const item = singleRegularItem(ctx.items);
          ctx.setVisible(!!item && isItemTracked(item));
        },
        onCommand: (_e, ctx) =>
          void untrackItem(
            singleRegularItem(ctx.items),
            Zotero.getMainWindow(),
          ),
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-check-updates"),
        icon,
        onShowing: (_e, ctx) => {
          const item = singleRegularItem(ctx.items);
          ctx.setVisible(!!item && isItemTracked(item));
          ctx.setEnabled(!isUpdateCheckRunning());
        },
        onCommand: async (_e, ctx) => {
          const item = singleRegularItem(ctx.items);
          if (!item) return;
          await runUpdateCheck([item]);
          await openDashboard({ select: item });
        },
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-version-history"),
        icon,
        onShowing: (_e, ctx) => {
          const item = singleRegularItem(ctx.items);
          ctx.setVisible(!!item && isItemTracked(item));
        },
        onCommand: (_e, ctx) => {
          const item = singleRegularItem(ctx.items);
          if (item) void openDashboard({ select: item });
        },
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-open-official"),
        icon,
        onShowing: (_e, ctx) => {
          const item = singleRegularItem(ctx.items);
          ctx.setVisible(!!item && isItemTracked(item));
        },
        onCommand: (_e, ctx) => {
          const item = singleRegularItem(ctx.items);
          if (item) openOfficialPage(item);
        },
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-compare"),
        icon,
        onShowing: (_e, ctx) => {
          ctx.setVisible(!!compareTargets(ctx.items));
          ctx.setEnabled(!isComparisonRunning());
        },
        onCommand: (_e, ctx) => void compareFromMenu(ctx.items),
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-download-pdf"),
        icon,
        onShowing: (_e, ctx) => {
          ctx.setVisible(regularItems(ctx.items).length > 0);
          ctx.setEnabled(!isPdfDownloadRunning());
        },
        onCommand: (_e, ctx) =>
          void downloadMissingPdfs(regularItems(ctx.items)),
      },
    ],
  });
  if (id) registered.push(id);
  else ztoolkit.log("item menu registration was refused by Zotero");
}

export function registerToolsMenu(): void {
  const id = Zotero.MenuManager.registerMenu({
    menuID: `${addon.data.config.addonRef}-tools-menu`,
    pluginID: addon.data.config.addonID,
    target: "main/menubar/tools",
    menus: [
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-catalog-open"),
        onCommand: () => void openCatalogWindow(),
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-updates-open"),
        onCommand: () => void openDashboard(),
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-updates-check"),
        onShowing: (_e, ctx) => ctx.setVisible(!isUpdateCheckRunning()),
        onCommand: () => void runUpdateCheck(),
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-updates-cancel"),
        onShowing: (_e, ctx) => ctx.setVisible(isUpdateCheckRunning()),
        onCommand: () => cancelUpdateCheck(),
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-pdfs-download"),
        onShowing: (_e, ctx) => ctx.setVisible(!isPdfDownloadRunning()),
        onCommand: () => void downloadMissingPdfs(),
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-pdfs-cancel"),
        onShowing: (_e, ctx) => ctx.setVisible(isPdfDownloadRunning()),
        onCommand: () => cancelPdfDownload(),
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-catalog-update"),
        onShowing: (_e, ctx) => ctx.setEnabled(!isCatalogUpdateRunning()),
        onCommand: () => void runCatalogUpdate(),
      },
      {
        menuType: "menuitem",
        l10nID: getLocaleID("menu-catalog-cancel"),
        onShowing: (_e, ctx) => ctx.setVisible(isCatalogUpdateRunning()),
        onCommand: () => cancelCatalogUpdate(),
      },
    ],
  });
  if (id) registered.push(id);
  else ztoolkit.log("tools menu registration was refused by Zotero");
}

export function unregisterMenus(): void {
  while (registered.length) {
    const id = registered.pop()!;
    try {
      Zotero.MenuManager.unregisterMenu(id);
    } catch (e) {
      ztoolkit.log("unregisterMenu failed", id, e);
    }
  }
}
