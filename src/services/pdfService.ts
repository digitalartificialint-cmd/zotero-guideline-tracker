/**
 * Full-text PDFs for guideline items already in Zotero: "Download missing
 * full-text PDFs" for all tracked guidelines or for selected items.
 */
import type { DiscoveredDocument } from "../core/models.ts";
import { getString } from "../platform/l10n.ts";
import { attachFullTextPdf, hasPdf } from "../zotero/pdfManager.ts";
import type { PdfDeps, PdfResult } from "../zotero/pdfManager.ts";
import { getClients } from "./clients.ts";
import { getCatalogRepository } from "./catalogService.ts";
import { findCatalogDocument } from "./updateService.ts";
import { buildTrackedItem } from "../core/itemMetadata.ts";
import { notify } from "./notificationService.ts";
import { log, openPopup } from "../platform/plugin.ts";

export function pdfDeps(): PdfDeps {
  const c = getClients();
  return { pmc: c.pmc, allowed: (url) => c.site.allowed(url) };
}

let running: { cancelled: boolean } | undefined;

const SILENT_POPUP = {
  changeLine: (_: unknown) => SILENT_POPUP,
  startCloseTimer: (_: number) => SILENT_POPUP,
};

export function isPdfDownloadRunning(): boolean {
  return !!running;
}

export function cancelPdfDownload(): void {
  if (running) running.cancelled = true;
}

function catalogDocFor(item: Zotero.Item): DiscoveredDocument | undefined {
  const repo = getCatalogRepository();
  if (!repo?.isReady) return undefined;
  try {
    return findCatalogDocument(
      buildTrackedItem(item, new Date()),
      repo.listDiscovered(),
    );
  } catch {
    return undefined;
  }
}

export interface PdfBatchSummary {
  added: number;
  bySource: Record<string, number>;
  existing: number;
  notFound: number;
  failed: number;
  cancelled: boolean;
}

/**
 * Download missing PDFs for the given items (default: all tracked
 * guidelines in their libraries). Items that already have a PDF are skipped.
 */
export async function downloadMissingPdfs(
  items?: Zotero.Item[],
  onDone?: (s: PdfBatchSummary) => void,
  opts: { quiet?: boolean } = {},
): Promise<PdfBatchSummary | undefined> {
  if (running) {
    if (!opts.quiet) notify(getString("pdf-busy"), "default");
    return undefined;
  }
  let targets = items;
  if (!targets) {
    const repo = getCatalogRepository();
    if (!repo?.isReady) {
      if (!opts.quiet) notify(getString("catalog-storage-not-ready"), "fail");
      return undefined;
    }
    targets = [];
    for (const t of repo.listTracked()) {
      const it = Zotero.Items.getByLibraryAndKey(t.libraryId, t.itemKey);
      if (it && !it.deleted && it.isRegularItem())
        targets.push(it as Zotero.Item);
    }
  }
  const todo = targets.filter((i) => i.isRegularItem() && !hasPdf(i));
  const summary: PdfBatchSummary = {
    added: 0,
    bySource: {},
    existing: targets.length - todo.length,
    notFound: 0,
    failed: 0,
    cancelled: false,
  };
  if (!todo.length) {
    if (!opts.quiet)
      notify(
        getString("pdf-none-missing", { args: { existing: summary.existing } }),
        "success",
      );
    onDone?.(summary);
    return summary;
  }
  const signal = { cancelled: false };
  running = signal;
  const popup = opts.quiet
    ? SILENT_POPUP
    : openPopup({
        closeOnClick: false,
        closeTime: -1,
      })
        .createLine({
          text: getString("pdf-start", { args: { count: todo.length } }),
          type: "default",
          progress: 0,
        })
        .show();
  const deps = { ...pdfDeps(), signal };
  try {
    for (let i = 0; i < todo.length; i++) {
      if (signal.cancelled) {
        summary.cancelled = true;
        break;
      }
      const item = todo[i];
      popup.changeLine({
        progress: Math.round((i / todo.length) * 100),
        text: getString("pdf-progress", {
          args: {
            done: i + 1,
            total: todo.length,
            title: String(item.getField("title")).slice(0, 60),
          },
        }),
      });
      let r: PdfResult;
      try {
        r = await attachFullTextPdf(item, catalogDocFor(item), deps);
      } catch (e) {
        r = { status: "failed", error: String(e) };
      }
      if (r.status === "added") {
        summary.added++;
        summary.bySource[r.source] = (summary.bySource[r.source] ?? 0) + 1;
      } else if (r.status === "exists") summary.existing++;
      else if (r.status === "failed") {
        summary.failed++;
        log("PDF failed", item.key, r.error);
      } else summary.notFound++;
    }
  } finally {
    running = undefined;
    popup.changeLine({
      progress: 100,
      type: summary.added ? "success" : "default",
      text: getString(summary.cancelled ? "pdf-cancelled" : "pdf-done", {
        args: {
          added: summary.added,
          site: summary.bySource.site ?? 0,
          pmc: summary.bySource.pmc ?? 0,
          zotero: summary.bySource.zotero ?? 0,
          notFound: summary.notFound,
          failed: summary.failed,
        },
      }),
    });
    popup.startCloseTimer(12000);
    onDone?.(summary);
  }
  return summary;
}
