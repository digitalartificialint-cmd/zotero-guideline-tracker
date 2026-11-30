import type { TrackedItem } from "./models.ts";
import { normalizeDOI, normalizePMID, readExtraField } from "./normalizer.ts";

/**
 * The subset of Zotero.Item used here. Structural, so tests can pass plain
 * objects. getField on Zotero.Item returns "" for fields the type lacks.
 */
export interface ItemLike {
  libraryID: number;
  key: string;
  deleted?: boolean;
  isRegularItem(): boolean;
  getField(field: string): unknown;
}

export type IneligibleReason =
  "no-item" | "not-regular" | "deleted" | "invalid-id";

export type Eligibility =
  { ok: true } | { ok: false; reason: IneligibleReason };

const ITEM_KEY_PATTERN = /^[A-Z0-9]{8}$/;

export function checkEligibility(item: ItemLike | undefined): Eligibility {
  if (!item) return { ok: false, reason: "no-item" };
  if (!item.isRegularItem()) return { ok: false, reason: "not-regular" };
  if (item.deleted) return { ok: false, reason: "deleted" };
  if (
    !Number.isInteger(item.libraryID) ||
    item.libraryID <= 0 ||
    !ITEM_KEY_PATTERN.test(item.key)
  ) {
    return { ok: false, reason: "invalid-id" };
  }
  return { ok: true };
}

function field(item: ItemLike, name: string): string | undefined {
  let v: unknown;
  try {
    v = item.getField(name);
  } catch {
    return undefined;
  }
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  return t || undefined;
}

/**
 * Build the persisted record for an eligible item. DOI and PMID fall back to
 * the Extra field (where Zotero stores them for item types lacking the field).
 */
export function buildTrackedItem(item: ItemLike, now: Date): TrackedItem {
  const elig = checkEligibility(item);
  if (!elig.ok) throw new Error(`Item not eligible: ${elig.reason}`);
  const extra = field(item, "extra");
  const record: TrackedItem = {
    libraryId: item.libraryID,
    itemKey: item.key,
    title: field(item, "title") ?? "",
    trackedAt: now.toISOString(),
  };
  const doi =
    normalizeDOI(field(item, "DOI")) ??
    normalizeDOI(readExtraField(extra, "DOI"));
  const pmid = normalizePMID(readExtraField(extra, "PMID"));
  const date = field(item, "date");
  const url = field(item, "url");
  if (doi) record.doi = doi;
  if (pmid) record.pmid = pmid;
  if (date) record.date = date;
  if (url) record.url = url;
  return record;
}
