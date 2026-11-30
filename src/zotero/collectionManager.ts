/**
 * Find or create a collection path such as Kılavuzlar/Kardiyoloji/ESC.
 * Existing collections with the same name (case-insensitive) are reused;
 * nothing is renamed, moved or deleted.
 */

function sameName(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
}

export class CollectionResolver {
  private readonly libraryID: number;
  private readonly cache = new Map<string, number>();
  /** Paths created during this session, for reporting. */
  readonly created: string[] = [];

  constructor(libraryID: number) {
    this.libraryID = libraryID;
  }

  async ensure(path: string[]): Promise<number> {
    if (!path.length) throw new Error("Empty collection path");
    if (!Zotero.Libraries.isEditable(this.libraryID))
      throw new Error("Library is read-only");
    let parentID: number | undefined;
    for (let depth = 1; depth <= path.length; depth++) {
      const key = path.slice(0, depth).join("\u0000");
      const cached = this.cache.get(key);
      if (cached !== undefined) {
        parentID = cached;
        continue;
      }
      const name = path[depth - 1];
      const siblings =
        parentID === undefined
          ? Zotero.Collections.getByLibrary(this.libraryID, false)
          : Zotero.Collections.getByParent(parentID, false);
      let col = siblings.find((c) => !c.deleted && sameName(c.name, name));
      if (!col) {
        col = new Zotero.Collection({
          name,
          libraryID: this.libraryID,
          ...(parentID !== undefined ? { parentID } : {}),
        });
        await col.saveTx();
        this.created.push(path.slice(0, depth).join(" / "));
      }
      this.cache.set(key, col.id);
      parentID = col.id;
    }
    return parentID!;
  }
}

/** Add an existing item to a collection; returns false if already there. */
export async function addItemToCollection(
  itemID: number,
  collectionID: number,
): Promise<boolean> {
  const item = Zotero.Items.get(itemID);
  if (!item || item.inCollection(collectionID)) return false;
  item.addToCollection(collectionID);
  await item.saveTx();
  return true;
}
