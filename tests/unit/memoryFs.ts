import type { FileSystem } from "../../src/storage/jsonStorage.ts";

/** In-memory FileSystem with optional failure injection. */
export class MemoryFs implements FileSystem {
  files = new Map<string, string>();
  dirs = new Set<string>();
  failNextWrite = false;
  writes = 0;

  async exists(p: string) {
    return this.files.has(p) || this.dirs.has(p);
  }
  async readUTF8(p: string) {
    const v = this.files.get(p);
    if (v === undefined) throw new Error(`ENOENT ${p}`);
    return v;
  }
  async writeAtomic(
    p: string,
    data: string,
    opts: { tmpPath: string; backupPath?: string },
  ) {
    this.writes++;
    this.files.set(opts.tmpPath, data);
    if (this.failNextWrite) {
      this.failNextWrite = false;
      this.files.delete(opts.tmpPath);
      throw new Error("disk full");
    }
    if (opts.backupPath && this.files.has(p)) {
      this.files.set(opts.backupPath, this.files.get(p)!);
    }
    this.files.set(p, data);
    this.files.delete(opts.tmpPath);
  }
  async copy(from: string, to: string) {
    this.files.set(to, await this.readUTF8(from));
  }
  async makeDirectory(p: string) {
    this.dirs.add(p);
  }
}

export const join = (...p: string[]) => p.join("/");
