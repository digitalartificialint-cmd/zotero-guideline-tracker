/**
 * Version archive (Phase 8): link the editions of one guideline as related
 * items and, on request, add replaced editions to an "Archived Guidelines"
 * collection. Items are never removed from other collections, changed or
 * deleted; every action needs the user's confirmation.
 */
import { getString } from "../platform/l10n.ts";
import { getPref } from "../platform/prefs.ts";
import {
  CollectionResolver,
  addItemToCollection,
} from "../zotero/collectionManager.ts";
import { canEditItem, relateItems } from "../zotero/itemManager.ts";
import { notify } from "./notificationService.ts";
import { log } from "../platform/plugin.ts";

function isTurkish(): boolean {
  return String(Zotero.locale ?? "").startsWith("tr");
}

export function archivePath(): string[] {
  const root =
    String(getPref("collectionRootName") ?? "").trim() ||
    (isTurkish() ? "Kılavuzlar" : "Clinical Guidelines");
  return [root, getString("archive-collection")];
}

function dateKey(item: Zotero.Item): string {
  let d: string;
  try {
    d = String(item.getField("date") ?? "");
  } catch {
    d = "";
  }
  const sql = Zotero.Date.multipartToSQL(Zotero.Date.strToMultipart(d));
  return sql && !sql.startsWith("0000") ? sql : "";
}

function confirm(
  win: Window | undefined,
  title: string,
  body: string,
): boolean {
  return Services.prompt.confirm(
    (win ?? Zotero.getMainWindow()) as any,
    title,
    body,
  );
}

/**
 * Relate each edition to the next one (by date), in both directions.
 * Returns the number of new links.
 */
export async function linkFamily(
  items: Zotero.Item[],
  win?: Window,
): Promise<number> {
  const list = [...new Map(items.map((i) => [i.id, i])).values()]
    .filter((i) => i.isRegularItem() && !i.deleted)
    .sort((a, b) => dateKey(a).localeCompare(dateKey(b)));
  if (list.length < 2) return 0;
  if (
    !confirm(
      win,
      getString("archive-link-title"),
      getString("archive-link-body", { args: { count: list.length } }),
    )
  )
    return 0;
  let links = 0;
  for (let i = 0; i + 1 < list.length; i++) {
    try {
      if (await relateItems(list[i], list[i + 1])) links++;
    } catch (e) {
      log("relate failed", list[i].key, e);
    }
  }
  notify(getString("archive-linked", { args: { count: links } }), "success");
  return links;
}

/** Add replaced editions to the archive collection (they stay elsewhere too). */
export async function archiveItems(
  items: Zotero.Item[],
  win?: Window,
): Promise<number> {
  const list = [...new Map(items.map((i) => [i.id, i])).values()].filter(
    (i) => i.isRegularItem() && !i.deleted,
  );
  if (!list.length) return 0;
  const path = archivePath();
  if (
    !confirm(
      win,
      getString("archive-title"),
      getString("archive-body", {
        args: { count: list.length, path: path.join(" / ") },
      }),
    )
  )
    return 0;
  let added = 0;
  let skipped = 0;
  const resolvers = new Map<number, CollectionResolver>();
  for (const item of list) {
    if (!canEditItem(item)) {
      skipped++;
      continue;
    }
    try {
      let r = resolvers.get(item.libraryID);
      if (!r) {
        r = new CollectionResolver(item.libraryID);
        resolvers.set(item.libraryID, r);
      }
      const col = await r.ensure(path);
      if (await addItemToCollection(item.id, col)) added++;
    } catch (e) {
      skipped++;
      log("archive failed", item.key, e);
    }
  }
  notify(
    getString("archive-done", {
      args: { added, skipped, path: path.join(" / ") },
    }),
    skipped ? "default" : "success",
  );
  return added;
}
