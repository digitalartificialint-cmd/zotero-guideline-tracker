import {
  normalizeDOI,
  normalizePMID,
  readExtraField,
} from "../core/normalizer.ts";
import { normalizeDocUrl } from "../providers/siteLinks.ts";

function urlKey(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return normalizeDocUrl(url);
  } catch {
    return undefined;
  }
}

/**
 * DOI/PMID/URL → item ID index of a library, used to mark catalog entries that
 * are already in Zotero and to avoid importing duplicates. Read-only.
 */
export class LibraryIndex {
  readonly libraryID: number;
  private readonly byDoi = new Map<string, number>();
  private readonly byPmid = new Map<string, number>();
  private readonly byUrl = new Map<string, number>();

  constructor(libraryID: number) {
    this.libraryID = libraryID;
  }

  static async build(libraryID: number): Promise<LibraryIndex> {
    const index = new LibraryIndex(libraryID);
    const items = await Zotero.Items.getAll(libraryID, true, false);
    for (const item of items) {
      if (item.isRegularItem()) index.add(item);
    }
    return index;
  }

  add(item: Zotero.Item): void {
    const get = (f: string) => {
      try {
        const v = item.getField(f as any);
        return typeof v === "string" ? v : "";
      } catch {
        return "";
      }
    };
    const extra = get("extra");
    const doi =
      normalizeDOI(get("DOI")) ?? normalizeDOI(readExtraField(extra, "DOI"));
    const pmid = normalizePMID(readExtraField(extra, "PMID"));
    if (doi) this.byDoi.set(doi, item.id);
    if (pmid) this.byPmid.set(pmid, item.id);
    const url = urlKey(get("url"));
    if (url) this.byUrl.set(url, item.id);
  }

  find(doc: { doi?: string; pmid?: string; url?: string }): number | undefined {
    const url = urlKey(doc.url);
    return (
      (doc.doi ? this.byDoi.get(doc.doi) : undefined) ??
      (doc.pmid ? this.byPmid.get(doc.pmid) : undefined) ??
      (url ? this.byUrl.get(url) : undefined)
    );
  }
}
