import type { StoreData } from "../core/models.ts";
import {
  SchemaError,
  createEmptyStore,
  validateAndMigrate,
} from "./migrations.ts";

/**
 * Minimal file-system surface. In Zotero this is backed by IOUtils (see
 * zotero/ioAdapter.ts); tests use an in-memory fake.
 */
export interface FileSystem {
  exists(path: string): Promise<boolean>;
  readUTF8(path: string): Promise<string>;
  /**
   * Write atomically: data goes to tmpPath, then replaces path. If backupPath
   * is given, the previous file is moved there first.
   */
  writeAtomic(
    path: string,
    data: string,
    opts: { tmpPath: string; backupPath?: string },
  ): Promise<void>;
  copy(from: string, to: string): Promise<void>;
  makeDirectory(path: string): Promise<void>;
}

export type LoadOutcome =
  | { status: "new" }
  | { status: "ok" }
  | { status: "recovered-from-backup"; corruptCopy: string; error: string }
  | { status: "reset"; corruptCopy: string; error: string }
  | { status: "read-only"; error: string };

export interface LoadResult {
  data: StoreData;
  outcome: LoadOutcome;
}

export interface JsonStoragePaths {
  dir: string;
  file: string;
  backup: string;
  tmp: string;
}

export function storagePaths(
  dir: string,
  join: (...p: string[]) => string,
): JsonStoragePaths {
  return {
    dir,
    file: join(dir, "tracker.json"),
    backup: join(dir, "tracker.json.bak"),
    tmp: join(dir, "tracker.json.tmp"),
  };
}

async function tryRead(
  fs: FileSystem,
  path: string,
): Promise<{ data?: StoreData; error?: unknown }> {
  try {
    const text = await fs.readUTF8(path);
    return { data: validateAndMigrate(JSON.parse(text)) };
  } catch (error) {
    return { error };
  }
}

/**
 * Loads and saves the store. Never silently discards an unreadable file:
 * a corrupt file is copied aside before anything replaces it, and a file
 * from a newer schema puts the storage in read-only mode.
 */
export class JsonStorage {
  readonly paths: JsonStoragePaths;
  private readonly fs: FileSystem;
  private readonly now: () => Date;
  private readOnlyReason: string | undefined;

  constructor(
    fs: FileSystem,
    paths: JsonStoragePaths,
    now: () => Date = () => new Date(),
  ) {
    this.fs = fs;
    this.paths = paths;
    this.now = now;
  }

  get readOnly(): string | undefined {
    return this.readOnlyReason;
  }

  async load(): Promise<LoadResult> {
    await this.fs.makeDirectory(this.paths.dir);
    if (!(await this.fs.exists(this.paths.file))) {
      if (await this.fs.exists(this.paths.backup)) {
        const b = await tryRead(this.fs, this.paths.backup);
        if (b.data) return { data: b.data, outcome: { status: "ok" } };
      }
      return { data: createEmptyStore(), outcome: { status: "new" } };
    }

    const main = await tryRead(this.fs, this.paths.file);
    if (main.data) return { data: main.data, outcome: { status: "ok" } };

    const message = String((main.error as Error)?.message ?? main.error);
    if (
      main.error instanceof SchemaError &&
      main.error.kind === "future-version"
    ) {
      this.readOnlyReason = message;
      return {
        data: createEmptyStore(),
        outcome: { status: "read-only", error: message },
      };
    }

    const stamp = this.now().toISOString().replace(/[:.]/g, "-");
    const corruptCopy = `${this.paths.file}.corrupt-${stamp}`;
    await this.fs.copy(this.paths.file, corruptCopy);

    if (await this.fs.exists(this.paths.backup)) {
      const b = await tryRead(this.fs, this.paths.backup);
      if (b.data) {
        return {
          data: b.data,
          outcome: {
            status: "recovered-from-backup",
            corruptCopy,
            error: message,
          },
        };
      }
    }
    return {
      data: createEmptyStore(),
      outcome: { status: "reset", corruptCopy, error: message },
    };
  }

  async save(data: StoreData): Promise<void> {
    if (this.readOnlyReason)
      throw new Error(`Storage is read-only: ${this.readOnlyReason}`);
    // Validate before writing so a bug cannot persist an unreadable file.
    validateAndMigrate(JSON.parse(JSON.stringify(data)));
    const hasCurrent = await this.fs.exists(this.paths.file);
    await this.fs.writeAtomic(this.paths.file, JSON.stringify(data), {
      tmpPath: this.paths.tmp,
      backupPath: hasCurrent ? this.paths.backup : undefined,
    });
  }
}
