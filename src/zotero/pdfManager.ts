/**
 * Full-text PDF attachment for guideline items, from permitted sources only,
 * in this order:
 *   1. the organization's public PDF (site discovery, robots.txt allowed)
 *   2. PMC Open Access data set (NLM; open access / reuse-licensed only)
 *   3. Zotero's own "Find Available PDF" (Unpaywall open access, DOI page,
 *      and the user's configured resolvers, e.g. an institutional proxy)
 * Paywalls are never bypassed. A failure never touches the item metadata.
 */
import type { DiscoveredDocument } from "../core/models.ts";
import {
  normalizeDOI,
  normalizePMID,
  readExtraField,
} from "../core/normalizer.ts";
import type { PmcOaClient } from "../providers/pmcOa.ts";

export type PdfSource = "site" | "pmc" | "zotero";

export type PdfResult =
  | { status: "exists" }
  | { status: "added"; source: PdfSource }
  | { status: "not-found" }
  | { status: "failed"; error: string };

export function hasPdf(item: Zotero.Item): boolean {
  if (!item.isRegularItem()) return false;
  for (const id of item.getAttachments(false)) {
    const att = Zotero.Items.get(id);
    if (att && !att.deleted && att.isPDFAttachment()) return true;
  }
  return false;
}

function field(item: Zotero.Item, f: string): string {
  try {
    const v = item.getField(f as any);
    return typeof v === "string" ? v : "";
  } catch {
    return "";
  }
}

export function itemIdentifiers(item: Zotero.Item): {
  doi?: string;
  pmid?: string;
} {
  const extra = field(item, "extra");
  return {
    doi:
      normalizeDOI(field(item, "DOI")) ??
      normalizeDOI(readExtraField(extra, "DOI")),
    pmid: normalizePMID(readExtraField(extra, "PMID")),
  };
}

async function importPdf(item: Zotero.Item, url: string): Promise<boolean> {
  const att = await Zotero.Attachments.importFromURL({
    libraryID: item.libraryID,
    url,
    parentItemID: item.id,
    title: "Full Text PDF",
    contentType: "application/pdf",
  } as any);
  return !!att;
}

export interface PdfDeps {
  pmc?: PmcOaClient;
  /** robots.txt check for site PDFs found earlier (re-checked here). */
  allowed?: (url: string) => Promise<boolean>;
  signal?: { cancelled: boolean };
}

export async function attachFullTextPdf(
  item: Zotero.Item,
  doc: DiscoveredDocument | undefined,
  deps: PdfDeps,
): Promise<PdfResult> {
  if (!item.isRegularItem()) return { status: "not-found" };
  if (hasPdf(item)) return { status: "exists" };
  if (!Zotero.Libraries.isEditable(item.libraryID))
    return { status: "failed", error: "Library is read-only" };
  const errors: string[] = [];

  // 1. Organization's public PDF.
  if (doc?.pdfUrl) {
    try {
      const ok = deps.allowed ? await deps.allowed(doc.pdfUrl) : true;
      if (ok && (await importPdf(item, doc.pdfUrl)))
        return { status: "added", source: "site" };
    } catch (e) {
      errors.push(`site: ${String(e)}`);
    }
  }
  if (deps.signal?.cancelled) return { status: "not-found" };

  // 2. PMC Open Access.
  const ids = itemIdentifiers(item);
  const pmid = ids.pmid ?? doc?.pmid;
  const doi = ids.doi ?? doc?.doi;
  if (deps.pmc && (pmid || doi)) {
    try {
      const url = await deps.pmc.findPdfUrl(
        pmid ? { pmid } : { doi },
        deps.signal,
      );
      if (url && (await importPdf(item, url)))
        return { status: "added", source: "pmc" };
    } catch (e) {
      errors.push(`pmc: ${String(e)}`);
    }
  }
  if (deps.signal?.cancelled) return { status: "not-found" };

  // 3. Zotero's Find Available PDF. For a web document without DOI/PMID it
  // would fetch the item's URL, so the site's robots.txt must allow that.
  const pageUrl = field(item, "url");
  let urlAllowed = !!pageUrl;
  if (!doi && !pmid && pageUrl && deps.allowed) {
    try {
      urlAllowed = await deps.allowed(pageUrl);
    } catch {
      urlAllowed = false;
    }
  }
  if (doi || pmid || urlAllowed) {
    try {
      const att = await Zotero.Attachments.addAvailableFile(item);
      if (att) return { status: "added", source: "zotero" };
    } catch (e) {
      errors.push(`zotero: ${String(e)}`);
    }
  }
  return errors.length
    ? { status: "failed", error: errors.join("; ") }
    : { status: "not-found" };
}
