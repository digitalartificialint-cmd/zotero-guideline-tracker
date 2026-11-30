/**
 * Merge discovered documents by identical PMID, DOI or (for website
 * documents) normalized URL only.
 * Parallel publications with different DOIs are kept separate on purpose.
 */
import type { DiscoveredDocument } from "./models.ts";
import { normalizeDocUrl } from "../providers/siteLinks.ts";

export function documentId(d: {
  pmid?: string;
  doi?: string;
  url?: string;
}): string {
  if (d.pmid) return `pmid:${d.pmid}`;
  if (d.doi) return `doi:${d.doi}`;
  if (d.url) return `url:${normalizeDocUrl(d.url)}`;
  throw new Error("Document needs a PMID, DOI or URL");
}

function union(a: string[], b: string[]): string[] {
  return [...new Set([...a, ...b])];
}

function mergeOne(
  old: DiscoveredDocument,
  inc: DiscoveredDocument,
): DiscoveredDocument {
  const merged: DiscoveredDocument = {
    ...old,
    // Latest classification wins; it reflects the current patterns.
    title: inc.title || old.title,
    pubTypes: inc.pubTypes.length ? inc.pubTypes : old.pubTypes,
    relevance:
      old.relevance === "guideline" || inc.relevance === "guideline"
        ? "guideline"
        : "related",
    kind: inc.kind !== "unknown" ? inc.kind : old.kind,
    publicationStatus:
      inc.publicationStatus !== "unknown"
        ? inc.publicationStatus
        : old.publicationStatus,
    classificationReasons: inc.classificationReasons,
    organizationIds: union(old.organizationIds, inc.organizationIds),
    pmid: old.pmid ?? inc.pmid,
    doi: old.doi ?? inc.doi,
    journal: inc.journal ?? old.journal,
    publicationDate: inc.publicationDate ?? old.publicationDate,
    url: inc.url ?? old.url,
    pdfUrl: inc.url !== undefined ? inc.pdfUrl : old.pdfUrl,
    sourcePage: inc.sourcePage ?? old.sourcePage,
    language: inc.language ?? old.language,
    evidence: [
      ...old.evidence.filter(
        (e) => !inc.evidence.some((n) => n.providerId === e.providerId),
      ),
      ...inc.evidence,
    ],
    firstSeenAt: old.firstSeenAt,
    lastSeenAt: inc.lastSeenAt,
  };
  if (old.crossref) merged.crossref = old.crossref;
  for (const k of ["url", "pdfUrl", "sourcePage", "language"] as const)
    if (merged[k] === undefined) delete merged[k];
  merged.id = documentId(merged);
  return merged;
}

/**
 * Merge incoming documents into the existing list. Returns the new list and
 * the ids of documents that were not present before.
 */
export function mergeDiscovered(
  existing: DiscoveredDocument[],
  incoming: DiscoveredDocument[],
): { documents: DiscoveredDocument[]; addedIds: string[] } {
  const docs = existing.map((d) => ({ ...d }));
  const byPmid = new Map<string, number>();
  const byDoi = new Map<string, number>();
  const byId = new Map<string, number>();
  const index = (d: DiscoveredDocument, i: number) => {
    if (d.pmid) byPmid.set(d.pmid, i);
    if (d.doi) byDoi.set(d.doi, i);
    byId.set(d.id, i);
  };
  docs.forEach(index);
  const addedIds: string[] = [];

  for (const inc of incoming) {
    const i =
      (inc.pmid !== undefined ? byPmid.get(inc.pmid) : undefined) ??
      (inc.doi !== undefined ? byDoi.get(inc.doi) : undefined) ??
      (inc.id.startsWith("url:") ? byId.get(inc.id) : undefined);
    if (i === undefined) {
      docs.push({ ...inc });
      index(inc, docs.length - 1);
      addedIds.push(inc.id);
    } else {
      docs[i] = mergeOne(docs[i], inc);
      index(docs[i], i);
    }
  }
  return { documents: docs, addedIds };
}
