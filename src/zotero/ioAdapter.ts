import type { FileSystem } from "../storage/jsonStorage.ts";

/** FileSystem backed by Gecko's IOUtils (available in Zotero 7+). */
export const ioUtilsFileSystem: FileSystem = {
  exists: (path) => IOUtils.exists(path),
  readUTF8: (path) => IOUtils.readUTF8(path),
  async writeAtomic(path, data, { tmpPath, backupPath }) {
    // IOUtils writes to tmpPath and renames it over path; backupFile moves
    // the previous file aside first.
    await IOUtils.writeUTF8(path, data, {
      tmpPath,
      backupFile: backupPath,
      flush: true,
    });
  },
  copy: (from, to) => IOUtils.copy(from, to),
  makeDirectory: (path) =>
    IOUtils.makeDirectory(path, {
      createAncestors: true,
      ignoreExisting: true,
    }),
};

/** Plugin data lives inside the Zotero data directory of the active profile. */
export function pluginDataDir(): string {
  return PathUtils.join(Zotero.DataDirectory.dir, "guideline-tracker");
}
