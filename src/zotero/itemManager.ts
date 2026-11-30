/**
 * Zotero item adapter. Only adds or removes the plugin's own tags; never
 * edits other fields and never deletes items.
 */

export const ZGT_TAGS = {
  tracked: "ZGT:Tracked",
  current: "ZGT:Current",
  updateAvailable: "ZGT:UpdateAvailable",
  focusedUpdate: "ZGT:FocusedUpdate",
  superseded: "ZGT:Superseded",
  draft: "ZGT:Draft",
  reviewRequired: "ZGT:ReviewRequired",
  withdrawn: "ZGT:Withdrawn",
} as const;

/** Tags that describe a tracked item's status; exactly one at a time. */
export const STATUS_TAGS: string[] = [
  ZGT_TAGS.current,
  ZGT_TAGS.updateAvailable,
  ZGT_TAGS.superseded,
  ZGT_TAGS.reviewRequired,
  ZGT_TAGS.withdrawn,
];

/** Zotero tag type 1 = automatic, which keeps it visually apart from manual tags. */
const AUTOMATIC_TAG = 1;

export type TagResult = "changed" | "unchanged" | "not-editable";

export function canEditItem(item: Zotero.Item): boolean {
  return Zotero.Libraries.isEditable(item.libraryID) && item.isEditable("edit");
}

export async function addPluginTag(
  item: Zotero.Item,
  tag: string,
): Promise<TagResult> {
  if (!canEditItem(item)) return "not-editable";
  if (item.hasTag(tag)) return "unchanged";
  item.addTag(tag, AUTOMATIC_TAG);
  await item.saveTx();
  return "changed";
}

export async function removePluginTag(
  item: Zotero.Item,
  tag: string,
): Promise<TagResult> {
  if (!canEditItem(item)) return "not-editable";
  if (!item.hasTag(tag)) return "unchanged";
  item.removeTag(tag);
  await item.saveTx();
  return "changed";
}

/**
 * Replace the item's status tag with `tag` (undefined = none) in one save.
 * Only the plugin's own status tags are touched.
 */
export async function setStatusTag(
  item: Zotero.Item,
  tag: string | undefined,
): Promise<TagResult> {
  if (!canEditItem(item)) return "not-editable";
  let changed = false;
  for (const t of STATUS_TAGS)
    if (t !== tag && item.hasTag(t)) {
      item.removeTag(t);
      changed = true;
    }
  if (tag && !item.hasTag(tag)) {
    item.addTag(tag, AUTOMATIC_TAG);
    changed = true;
  }
  if (!changed) return "unchanged";
  await item.saveTx();
  return "changed";
}

/** Link two items as related (both directions), if both are editable. */
export async function relateItems(
  a: Zotero.Item,
  b: Zotero.Item,
): Promise<boolean> {
  if (!canEditItem(a) || !canEditItem(b) || a.libraryID !== b.libraryID)
    return false;
  const changedA = a.addRelatedItem(b);
  const changedB = b.addRelatedItem(a);
  if (changedA) await a.saveTx();
  if (changedB) await b.saveTx();
  return changedA || changedB;
}
