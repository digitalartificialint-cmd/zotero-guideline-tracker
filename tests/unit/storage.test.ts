import { test } from "node:test";
import assert from "node:assert/strict";
import { JsonStorage, storagePaths } from "../../src/storage/jsonStorage.ts";
import { TrackingRepository } from "../../src/storage/repository.ts";
import {
  CURRENT_SCHEMA_VERSION,
  SchemaError,
  createEmptyStore,
  validateAndMigrate,
} from "../../src/storage/migrations.ts";
import type { TrackedItem } from "../../src/core/models.ts";
import { MemoryFs, join } from "./memoryFs.ts";

const paths = storagePaths("/data/guideline-tracker", join);
const fixedNow = () => new Date("2026-11-30T12:00:00.000Z");

function item(key: string, libraryId = 1): TrackedItem {
  return {
    libraryId,
    itemKey: key,
    title: `T ${key}`,
    trackedAt: "2026-11-30T00:00:00.000Z",
  };
}

async function openRepo(fs: MemoryFs) {
  const repo = new TrackingRepository(new JsonStorage(fs, paths, fixedNow));
  const outcome = await repo.init();
  return { repo, outcome };
}

test("new store starts empty and persists across restarts", async () => {
  const fs = new MemoryFs();
  const { repo, outcome } = await openRepo(fs);
  assert.equal(outcome.status, "new");
  assert.equal(await repo.addTracked(item("AAAA1111")), "added");
  const stored = JSON.parse(fs.files.get(paths.file)!);
  assert.equal(stored.schemaVersion, CURRENT_SCHEMA_VERSION);

  const { repo: again, outcome: o2 } = await openRepo(fs);
  assert.equal(o2.status, "ok");
  assert.equal(again.isTracked(1, "AAAA1111"), true);
});

test("duplicate tracking is prevented by libraryId + itemKey", async () => {
  const fs = new MemoryFs();
  const { repo } = await openRepo(fs);
  assert.equal(await repo.addTracked(item("AAAA1111")), "added");
  const writes = fs.writes;
  assert.equal(await repo.addTracked(item("AAAA1111")), "already-tracked");
  assert.equal(fs.writes, writes, "no write for a no-op");
  assert.equal(
    await repo.addTracked(item("AAAA1111", 2)),
    "added",
    "other library is distinct",
  );
  assert.equal(repo.listTracked().length, 2);
});

test("concurrent adds are serialized and do not duplicate", async () => {
  const fs = new MemoryFs();
  const { repo } = await openRepo(fs);
  const results = await Promise.all([
    repo.addTracked(item("AAAA1111")),
    repo.addTracked(item("AAAA1111")),
    repo.addTracked(item("BBBB2222")),
  ]);
  assert.deepEqual(results.sort(), ["added", "added", "already-tracked"]);
  const { repo: again } = await openRepo(fs);
  assert.equal(again.listTracked().length, 2);
});

test("removing tracking only removes the record", async () => {
  const fs = new MemoryFs();
  const { repo } = await openRepo(fs);
  await repo.addTracked(item("AAAA1111"));
  await repo.addTracked(item("BBBB2222"));
  assert.equal(await repo.removeTracked(1, "AAAA1111"), "removed");
  assert.equal(await repo.removeTracked(1, "AAAA1111"), "not-tracked");
  assert.deepEqual(
    repo.listTracked().map((t) => t.itemKey),
    ["BBBB2222"],
  );
});

test("failed write rolls back memory and keeps the old file", async () => {
  const fs = new MemoryFs();
  const { repo } = await openRepo(fs);
  await repo.addTracked(item("AAAA1111"));
  const before = fs.files.get(paths.file);
  fs.failNextWrite = true;
  await assert.rejects(repo.addTracked(item("BBBB2222")), /disk full/);
  assert.equal(repo.isTracked(1, "BBBB2222"), false);
  assert.equal(fs.files.get(paths.file), before);
  assert.equal(fs.files.has(paths.tmp), false);
  assert.equal(
    await repo.addTracked(item("CCCC3333")),
    "added",
    "queue continues after failure",
  );
});

test("corrupt file is copied aside and backup restored", async () => {
  const fs = new MemoryFs();
  const { repo } = await openRepo(fs);
  await repo.addTracked(item("AAAA1111"));
  await repo.addTracked(item("BBBB2222")); // creates .bak with AAAA only
  fs.files.set(paths.file, "{ not json");

  const { repo: again, outcome } = await openRepo(fs);
  assert.equal(outcome.status, "recovered-from-backup");
  if (outcome.status !== "recovered-from-backup") return;
  assert.equal(fs.files.get(outcome.corruptCopy), "{ not json");
  assert.equal(again.isTracked(1, "AAAA1111"), true);
});

test("corrupt file without backup resets but keeps a copy", async () => {
  const fs = new MemoryFs();
  fs.files.set(
    paths.file,
    JSON.stringify({ schemaVersion: 1, trackedItems: "x" }),
  );
  const { repo, outcome } = await openRepo(fs);
  assert.equal(outcome.status, "reset");
  if (outcome.status !== "reset") return;
  assert.match(
    outcome.corruptCopy,
    /tracker\.json\.corrupt-2026-11-30T12-00-00-000Z$/,
  );
  assert.ok(fs.files.has(outcome.corruptCopy));
  assert.equal(repo.listTracked().length, 0);
});

test("file from a newer schema is never overwritten", async () => {
  const fs = new MemoryFs();
  const future = JSON.stringify({ ...createEmptyStore(), schemaVersion: 99 });
  fs.files.set(paths.file, future);
  const { repo, outcome } = await openRepo(fs);
  assert.equal(outcome.status, "read-only");
  await assert.rejects(repo.addTracked(item("AAAA1111")), /read-only/);
  assert.equal(fs.files.get(paths.file), future);
});

test("schema validation rejects bad records and duplicates", () => {
  assert.throws(() => validateAndMigrate(null), SchemaError);
  assert.throws(() => validateAndMigrate({ schemaVersion: 0 }), SchemaError);
  const base = createEmptyStore();
  assert.throws(
    () =>
      validateAndMigrate({
        ...base,
        trackedItems: [
          { libraryId: 1, itemKey: "", title: "", trackedAt: "x" },
        ],
      }),
    SchemaError,
  );
  assert.throws(
    () =>
      validateAndMigrate({
        ...base,
        trackedItems: [item("AAAA1111"), item("AAAA1111")],
      }),
    /duplicate/,
  );
  assert.deepEqual(
    validateAndMigrate({ ...base, trackedItems: [item("AAAA1111")] })
      .trackedItems,
    [item("AAAA1111")],
  );
});

test("schema 1 files migrate to the current schema without losing data", async () => {
  const fs = new MemoryFs();
  const v1 = {
    schemaVersion: 1,
    trackedItems: [item("AAAA1111")],
    families: [],
    versions: [],
    candidates: [],
    checkHistory: [],
  };
  fs.files.set(paths.file, JSON.stringify(v1));
  const { repo, outcome } = await openRepo(fs);
  assert.equal(outcome.status, "ok");
  assert.equal(repo.isTracked(1, "AAAA1111"), true);
  assert.deepEqual(repo.listDiscovered(), []);
  await repo.addTracked(item("BBBB2222"));
  assert.equal(
    JSON.parse(fs.files.get(paths.file)!).schemaVersion,
    CURRENT_SCHEMA_VERSION,
  );
  assert.equal(
    JSON.parse(fs.files.get(paths.backup)!).schemaVersion,
    1,
    "previous file kept as backup",
  );
});

test("schema 2 files migrate to 3 and url ids validate", () => {
  const v2 = { ...createEmptyStore(), schemaVersion: 2 };
  const migrated = validateAndMigrate(v2);
  assert.equal(migrated.schemaVersion, CURRENT_SCHEMA_VERSION);
  const doc = {
    id: "url:https://goldcopd.org/a.pdf",
    organizationIds: ["int.gold"],
    title: "2027 GOLD Report",
    pubTypes: [],
    relevance: "guideline",
    kind: "full-guideline",
    publicationStatus: "final",
    classificationReasons: [],
    evidence: [],
    url: "https://goldcopd.org/a.pdf",
    pdfUrl: "https://goldcopd.org/a.pdf",
    firstSeenAt: "2026-11-30T00:00:00.000Z",
    lastSeenAt: "2026-11-30T00:00:00.000Z",
  };
  assert.equal(
    validateAndMigrate({ ...createEmptyStore(), discovered: [doc] }).discovered
      .length,
    1,
  );
  assert.throws(
    () =>
      validateAndMigrate({
        ...createEmptyStore(),
        discovered: [{ ...doc, pdfUrl: 5 }],
      }),
    SchemaError,
  );
});
