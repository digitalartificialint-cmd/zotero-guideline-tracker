/**
 * Identifier normalization. Pure functions, no Zotero dependency.
 */

const DOI_PATTERN = /^10\.\d{4,9}\/\S+$/;

/**
 * Normalize a DOI for comparison and storage.
 * Strips whitespace, `doi:` prefixes and resolver URLs, and lower-cases it
 * (DOIs are case-insensitive). Returns undefined if the result is not a DOI.
 */
export function normalizeDOI(input: unknown): string | undefined {
  if (typeof input !== "string") return undefined;
  let s = input.replace(/\s+/g, "").trim();
  if (!s) return undefined;
  try {
    s = decodeURIComponent(s);
  } catch {
    // keep raw value if it is not valid percent-encoding
  }
  s = s
    .replace(/^(?:https?:\/\/)?(?:dx\.)?doi\.org\//i, "")
    .replace(/^doi:/i, "")
    .replace(/[.,;]+$/, "")
    .toLowerCase();
  return DOI_PATTERN.test(s) ? s : undefined;
}

/** Normalize a PubMed ID: digits only, no leading zeros. */
export function normalizePMID(input: unknown): string | undefined {
  if (typeof input !== "string" && typeof input !== "number") return undefined;
  const s = String(input)
    .trim()
    .replace(/^pmid:\s*/i, "");
  if (!/^\d+$/.test(s)) return undefined;
  const n = s.replace(/^0+/, "");
  return n && n.length <= 9 ? n : undefined;
}

/**
 * Read `Key: value` lines from Zotero's Extra field (e.g. `PMID: 123`,
 * `DOI: 10.1000/x`). Returns the first match for the key, case-insensitive.
 */
export function readExtraField(
  extra: string | undefined,
  key: string,
): string | undefined {
  if (!extra) return undefined;
  const wanted = key.toLowerCase();
  for (const line of extra.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z][\w -]*?)\s*:\s*(.+?)\s*$/.exec(line);
    if (m && m[1].toLowerCase() === wanted) return m[2];
  }
  return undefined;
}

/** Stable key for a library-scoped Zotero item. */
export function itemRefKey(libraryId: number, itemKey: string): string {
  return `${libraryId}/${itemKey}`;
}
