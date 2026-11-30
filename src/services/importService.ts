/**
 * Import catalog documents into Zotero using Zotero's own identifier lookup
 * (the "Add Item by Identifier" flow in chrome/content/zotero/lookup.js).
 * Full-text PDFs come from permitted sources only (see pdfManager.ts); a
 * PDF failure never affects the imported metadata.
 *
 * Website documents (no DOI/PMID) become "report" items with the
 * organization as author; their PDF is downloaded only from a public URL
 * that robots.txt allows (pdfUrl is set by discovery only in that case).
 */
import type { DiscoveredDocument } from "../core/models.ts";
import { buildTrackedItem } from "../core/itemMetadata.ts";
import type { TrackingRepository } from "../storage/repository.ts";
import type { LibraryIndex } from "../zotero/libraryIndex.ts";
import { ZGT_TAGS, addPluginTag } from "../zotero/itemManager.ts";
import { addItemToCollection } from "../zotero/collectionManager.ts";
import { attachFullTextPdf } from "../zotero/pdfManager.ts";
import type { PdfDeps, PdfSource } from "../zotero/pdfManager.ts";
import { log } from "../platform/plugin.ts";

export type ImportOutcome =
  | {
      status: "imported";
      itemID: number;
      pdf: "added" | "not-found" | "skipped" | "failed";
      pdfSource?: PdfSource;
    }
  | {
      status: "exists";
      itemID: number;
      /** Result of adding the existing item to the target collection. */
      collection?: "added" | "already" | "failed";
    }
  | { status: "failed"; error: string };

export interface ImportOptions {
  libraryID: number;
  /** Target collection for a document; undefined = library root. */
  collectionFor?: (doc: DiscoveredDocument) => Promise<number | undefined>;
  /** Also file items that are already in the library into the collection. */
  fileExisting?: boolean;
  findPdf: boolean;
  /** Sources for full-text PDFs (PMC client, robots check). */
  pdf?: PdfDeps;
  /** Organization (full name) to credit as author of a website document. */
  institutionFor?: (doc: DiscoveredDocument) => string | undefined;
  signal?: { cancelled: boolean };
  onProgress?: (done: number, total: number, doc: DiscoveredDocument) => void;
}

async function translateIdentifier(
  identifier: { DOI: string } | { PMID: string },
  libraryID: number,
  collectionID?: number,
): Promise<Zotero.Item[]> {
  const translate = new Zotero.Translate.Search();
  translate.setIdentifier(identifier);
  const translators = await translate.getTranslators();
  if (!translators?.length) return [];
  translate.setTranslator(translators);
  const items = await translate.translate({
    libraryID,
    collections: collectionID ? [collectionID] : false,
    saveAttachments: false,
  });
  return Array.isArray(items) ? items : [];
}

async function createReportItem(
  doc: DiscoveredDocument,
  libraryID: number,
  collectionID: number | undefined,
  institution: string | undefined,
): Promise<Zotero.Item> {
  const item = new Zotero.Item("report");
  item.libraryID = libraryID;
  item.setField("title", doc.title);
  if (doc.publicationDate) item.setField("date", doc.publicationDate);
  if (doc.url) {
    item.setField("url", doc.url);
    item.setField("accessDate", Zotero.Date.dateToSQL(new Date(), true));
  }
  if (doc.language) item.setField("language", doc.language);
  if (institution) {
    item.setField("institution", institution);
    item.setCreators([
      { name: institution, creatorType: "author", fieldMode: 1 } as any,
    ]);
  }
  if (doc.sourcePage)
    item.setField("extra", `ZGT-Source-Page: ${doc.sourcePage}`);
  if (collectionID) item.setCollections([collectionID]);
  await item.saveTx();
  return item;
}

export async function importDocuments(
  docs: DiscoveredDocument[],
  index: LibraryIndex,
  repository: TrackingRepository | undefined,
  opts: ImportOptions,
): Promise<Map<string, ImportOutcome>> {
  const results = new Map<string, ImportOutcome>();
  for (let i = 0; i < docs.length; i++) {
    if (opts.signal?.cancelled) break;
    const doc = docs[i];
    opts.onProgress?.(i, docs.length, doc);
    const existing = index.find(doc);
    if (existing !== undefined) {
      let collection: "added" | "already" | "failed" | undefined;
      if (opts.fileExisting && opts.collectionFor) {
        try {
          const colID = await opts.collectionFor(doc);
          if (colID !== undefined)
            collection = (await addItemToCollection(existing, colID))
              ? "added"
              : "already";
        } catch (e) {
          log("add existing item to collection failed", e);
          collection = "failed";
        }
      }
      results.set(doc.id, { status: "exists", itemID: existing, collection });
      continue;
    }
    try {
      const collectionID = await opts.collectionFor?.(doc);
      let item: Zotero.Item | undefined;
      let lastError: unknown;
      if (!doc.doi && !doc.pmid) {
        item = await createReportItem(
          doc,
          opts.libraryID,
          collectionID,
          opts.institutionFor?.(doc),
        );
      } else {
        let items: Zotero.Item[] = [];
        // DOI first (publisher metadata), PubMed as fallback.
        const attempts: Array<{ DOI: string } | { PMID: string }> = [];
        if (doc.doi) attempts.push({ DOI: doc.doi });
        if (doc.pmid) attempts.push({ PMID: doc.pmid });
        for (const identifier of attempts) {
          try {
            items = await translateIdentifier(
              identifier,
              opts.libraryID,
              collectionID,
            );
          } catch (e) {
            lastError = e;
          }
          if (items.length) break;
        }
        item = items.find((x) => x.isRegularItem());
      }
      if (!item) {
        results.set(doc.id, {
          status: "failed",
          error: lastError ? String(lastError) : "No metadata found",
        });
        continue;
      }
      index.add(item);
      await addPluginTag(item, ZGT_TAGS.tracked);
      try {
        await repository?.addTracked(buildTrackedItem(item, new Date()));
      } catch (e) {
        log("auto-track failed", e);
      }
      let pdf: "added" | "not-found" | "skipped" | "failed" = "skipped";
      let pdfSource: PdfSource | undefined;
      if (opts.findPdf) {
        try {
          const r = await attachFullTextPdf(item, doc, {
            ...opts.pdf,
            signal: opts.signal,
          });
          if (r.status === "added") {
            pdf = "added";
            pdfSource = r.source;
          } else if (r.status === "exists") pdf = "added";
          else if (r.status === "failed") {
            log("PDF download failed", r.error);
            pdf = "failed";
          } else pdf = "not-found";
        } catch (e) {
          log("PDF download failed", e);
          pdf = "failed";
        }
      }
      results.set(doc.id, {
        status: "imported",
        itemID: item.id,
        pdf,
        ...(pdfSource ? { pdfSource } : {}),
      });
    } catch (e) {
      results.set(doc.id, { status: "failed", error: String(e) });
    }
  }
  opts.onProgress?.(docs.length, docs.length, docs[docs.length - 1]);
  return results;
}
