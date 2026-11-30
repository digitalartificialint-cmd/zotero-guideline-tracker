/**
 * Zotero side of version comparison (Phase 8): pick the two versions, read
 * their PDF text with Zotero's own PDF worker (local, nothing is sent
 * anywhere), compare deterministically and keep the user's review state.
 */
import { CATALOG } from "../catalog/catalogData.ts";
import { compareDocuments } from "../compare/diff.ts";
import { pagesFromFulltext, toBlocks } from "../compare/extract.ts";
import type {
  ComparisonRecord,
  ComparisonResult,
  DocRef,
  DocText,
  ReviewStatus,
} from "../compare/types.ts";
import { buildTrackedItem } from "../core/itemMetadata.ts";
import { getString } from "../platform/l10n.ts";
import { getCatalogRepository } from "./catalogService.ts";
import { notify } from "./notificationService.ts";
import {
  findCatalogDocument,
  inferOrganizations,
  trackedVersionId,
} from "./updateService.ts";
import { openPopup } from "../platform/plugin.ts";

let running = false;

export function isComparisonRunning(): boolean {
  return running;
}

/** First PDF attachment whose file exists. */
export async function pdfAttachment(
  item: Zotero.Item,
): Promise<Zotero.Item | undefined> {
  if (!item.isRegularItem()) return undefined;
  for (const id of item.getAttachments(false)) {
    const att = Zotero.Items.get(id) as Zotero.Item | undefined;
    if (!att || att.deleted || !att.isPDFAttachment()) continue;
    try {
      if (await att.fileExists()) return att;
    } catch {
      /* try the next one */
    }
  }
  return undefined;
}

function hasPdfAttachment(item: Zotero.Item): boolean {
  return item.getAttachments(false).some((id) => {
    const a = Zotero.Items.get(id) as Zotero.Item | undefined;
    return !!a && !a.deleted && a.isPDFAttachment();
  });
}

function field(item: Zotero.Item, f: string): string {
  try {
    return String(item.getField(f as any) ?? "");
  } catch {
    return "";
  }
}

/** Organizations of an item: tracked record, catalog document or title. */
export function organizationsOf(item: Zotero.Item): string[] {
  const repo = getCatalogRepository();
  const t = buildTrackedItem(item, new Date());
  if (repo?.isReady) {
    const tracked = repo.getTracked(item.libraryID, item.key);
    if (tracked?.organizationIds?.length) return tracked.organizationIds;
    const doc = findCatalogDocument(t, repo.listDiscovered());
    if (doc?.organizationIds.length) return doc.organizationIds;
  }
  return inferOrganizations(t.title, CATALOG);
}

function sortKey(item: Zotero.Item): string {
  const d = field(item, "date");
  const parsed = Zotero.Date.multipartToSQL(Zotero.Date.strToMultipart(d));
  return parsed && !parsed.startsWith("0000") ? parsed : "";
}

/**
 * Other versions of the same guideline that are in the library with a PDF:
 * family versions known to ZGT and items related to this one.
 */
export function comparisonPartners(item: Zotero.Item): Zotero.Item[] {
  const out = new Map<number, Zotero.Item>();
  const add = (it: Zotero.Item | false | undefined) => {
    if (
      it &&
      it.id !== item.id &&
      !it.deleted &&
      it.isRegularItem() &&
      it.libraryID === item.libraryID &&
      hasPdfAttachment(it)
    )
      out.set(it.id, it);
  };
  const repo = getCatalogRepository();
  if (repo?.isReady) {
    const own = trackedVersionId({
      libraryId: item.libraryID,
      itemKey: item.key,
    });
    const versions = repo.listVersions();
    const tracked = repo.getTracked(item.libraryID, item.key);
    const familyIds = new Set(
      [
        tracked?.familyId,
        ...versions
          .filter(
            (v) =>
              v.id === own ||
              (v.zoteroItemKey === item.key &&
                (v.zoteroLibraryId ?? item.libraryID) === item.libraryID),
          )
          .map((v) => v.familyId),
      ].filter((x): x is string => !!x),
    );
    for (const v of versions)
      if (familyIds.has(v.familyId) && v.zoteroItemKey)
        add(
          Zotero.Items.getByLibraryAndKey(
            v.zoteroLibraryId ?? item.libraryID,
            v.zoteroItemKey,
          ) as Zotero.Item | false,
        );
    for (const c of repo.listCandidates())
      if (
        familyIds.has(c.familyId) &&
        c.status === "accepted" &&
        c.acceptedItemKey
      )
        add(
          Zotero.Items.getByLibraryAndKey(item.libraryID, c.acceptedItemKey) as
            Zotero.Item | false,
        );
  }
  for (const key of item.relatedItems ?? []) {
    const [, k] = String(key).split("/").slice(-2);
    const it = Zotero.Items.getByLibraryAndKey(
      item.libraryID,
      k ?? String(key),
    );
    add(it as Zotero.Item | false);
  }
  return [...out.values()].sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
}

async function readDoc(item: Zotero.Item): Promise<DocText> {
  const att = await pdfAttachment(item);
  if (!att) throw new ComparisonError("no-pdf", field(item, "title"));
  let r: { text?: string; extractedPages?: number; totalPages?: number };
  try {
    r = await (Zotero as any).PDFWorker.getFullText(att.id, null, true);
  } catch (e) {
    throw new ComparisonError(
      "extract-failed",
      `${field(item, "title")}: ${e instanceof Error ? e.message : String(e)}`,
    );
  }
  const total = Number(r?.totalPages) || 0;
  const extraction = pagesFromFulltext(
    String(r?.text ?? ""),
    total,
    Number(r?.extractedPages) || total,
  );
  let md5: string | undefined;
  try {
    md5 = (await (att as any).attachmentHash) || undefined;
  } catch {
    md5 = undefined;
  }
  const ref: DocRef = {
    libraryId: item.libraryID,
    itemKey: item.key,
    attachmentKey: att.key,
    title: field(item, "title"),
    ...(field(item, "date") ? { date: field(item, "date") } : {}),
    ...(md5 ? { md5 } : {}),
    versionId: trackedVersionId({
      libraryId: item.libraryID,
      itemKey: item.key,
    }),
    organizationIds: organizationsOf(item),
  };
  return { ref, extraction, blocks: toBlocks(extraction) };
}

export class ComparisonError extends Error {
  readonly code: "no-pdf" | "extract-failed" | "busy" | "same-item";
  constructor(code: ComparisonError["code"], message = "") {
    super(message || code);
    this.code = code;
  }
}

/** Grades are compared only when both versions share an organization. */
export function sameOrganization(a: DocRef, b: DocRef): boolean {
  const A = new Set(a.organizationIds ?? []);
  return !!A.size && (b.organizationIds ?? []).some((o) => A.has(o));
}

/**
 * Compare two items (older = A by date). Shows progress; returns the
 * result, or undefined after telling the user why it failed.
 */
export async function compareItems(
  x: Zotero.Item,
  y: Zotero.Item,
): Promise<ComparisonResult | undefined> {
  if (running) {
    notify(getString("cmp-busy"), "default");
    return undefined;
  }
  if (x.id === y.id) {
    notify(getString("cmp-same-item"), "fail");
    return undefined;
  }
  const [older, newer] =
    sortKey(x) && sortKey(y) && sortKey(x) > sortKey(y) ? [y, x] : [x, y];
  running = true;
  const popup = openPopup({
    closeOnClick: true,
    closeTime: -1,
  })
    .createLine({
      text: getString("cmp-reading", {
        args: { title: field(older, "title").slice(0, 70) },
      }),
      type: "default",
      progress: 10,
    })
    .show();
  try {
    const A = await readDoc(older);
    popup.changeLine({
      progress: 50,
      text: getString("cmp-reading", {
        args: { title: field(newer, "title").slice(0, 70) },
      }),
    });
    const B = await readDoc(newer);
    popup.changeLine({ progress: 85, text: getString("cmp-comparing") });
    // Let the progress window paint before the synchronous diff.
    await Zotero.Promise.delay(30);
    const result = compareDocuments(A, B, {
      gradingComparable: sameOrganization(A.ref, B.ref),
    });
    await saveRecord(result);
    popup.changeLine({
      progress: 100,
      type: "success",
      text: getString("cmp-done", {
        args: {
          changed: result.counts.changed,
          onlyA: result.counts.onlyA,
          onlyB: result.counts.onlyB,
        },
      }),
    });
    popup.startCloseTimer(5000);
    return result;
  } catch (e) {
    const code = e instanceof ComparisonError ? e.code : "extract-failed";
    popup.changeLine({
      progress: 100,
      type: "fail",
      text: getString(`cmp-error-${code}` as any, {
        args: { message: e instanceof Error ? e.message : String(e) },
      }),
    });
    popup.startCloseTimer(12000);
    return undefined;
  } finally {
    running = false;
  }
}

/** Create or refresh the stored record (review marks are kept). */
async function saveRecord(r: ComparisonResult): Promise<void> {
  const repo = getCatalogRepository();
  if (!repo?.isWritable) return;
  const prev = repo.getComparison(r.id);
  const ids = new Set(r.changes.map((c) => c.id));
  await repo.saveComparison({
    id: r.id,
    a: r.a.ref,
    b: r.b.ref,
    createdAt: prev?.createdAt ?? r.createdAt,
    updatedAt: r.createdAt,
    reviewStatus: prev?.reviewStatus ?? "not-reviewed",
    ...(prev?.note ? { note: prev.note } : {}),
    // Marks of changes that no longer exist are dropped.
    reviewed: (prev?.reviewed ?? []).filter((id) => ids.has(id)),
    counts: r.counts,
  });
}

export function getComparisonRecord(id: string): ComparisonRecord | undefined {
  return getCatalogRepository()?.getComparison(id);
}

export async function updateReview(
  id: string,
  change: {
    status?: ReviewStatus;
    note?: string;
    reviewed?: { changeId: string; on: boolean };
  },
): Promise<ComparisonRecord | undefined> {
  const repo = getCatalogRepository();
  const rec = repo?.getComparison(id);
  if (!repo?.isWritable || !rec) return rec;
  if (change.status) rec.reviewStatus = change.status;
  if (change.note !== undefined) {
    const n = change.note.trim();
    if (n) rec.note = n;
    else delete rec.note;
  }
  if (change.reviewed) {
    const s = new Set(rec.reviewed);
    if (change.reviewed.on) s.add(change.reviewed.changeId);
    else s.delete(change.reviewed.changeId);
    rec.reviewed = [...s];
    if (rec.reviewStatus === "not-reviewed" && change.reviewed.on)
      rec.reviewStatus = "in-review";
  }
  rec.updatedAt = new Date().toISOString();
  await repo.saveComparison(rec);
  return rec;
}
