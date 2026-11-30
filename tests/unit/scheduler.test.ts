import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HOUR,
  MINUTE,
  STARTUP_DELAY_MS,
  TICK_MS,
  afterRun,
  candidatesToNotify,
  catalogDue,
  isDue,
  newCatalogGuidelines,
  nextDueAt,
  normalizeInterval,
  organizationInBackoff,
  retryDelayMs,
} from "../../src/core/schedule.ts";
import { Scheduler } from "../../src/services/scheduler.ts";
import type {
  CatalogRunResult,
  Notice,
  SchedulerRepo,
  SchedulerSettings,
} from "../../src/services/scheduler.ts";
import type {
  CheckHistoryEntry,
  DiscoveredDocument,
  OrganizationCheck,
  SchedulerState,
  TrackedItem,
  UpdateCandidate,
} from "../../src/core/models.ts";
import type { UpdateCheckSummary } from "../../src/services/updateService.ts";
import {
  CURRENT_SCHEMA_VERSION,
  SchemaError,
  createEmptyStore,
  validateAndMigrate,
} from "../../src/storage/migrations.ts";
import type { Organization } from "../../src/catalog/types.ts";

const T0 = Date.parse("2026-11-30T12:00:00.000Z");
const iso = (ms: number) => new Date(ms).toISOString();

// ---- pure policy ----

test("interval: only 6/12/24/168 h, else 24", () => {
  assert.equal(normalizeInterval(6), 6);
  assert.equal(normalizeInterval("168"), 168);
  assert.equal(normalizeInterval(5), 24);
  assert.equal(normalizeInterval(undefined), 24);
});

test("due: never run = due at once; then every interval", () => {
  const never: SchedulerState = { failures: 0 };
  assert.equal(nextDueAt(never, 24), 0);
  assert.ok(isDue(never, 24, T0));
  const ran: SchedulerState = { failures: 0, lastRunAt: iso(T0) };
  assert.ok(!isDue(ran, 24, T0 + 23 * HOUR));
  assert.ok(isDue(ran, 24, T0 + 24 * HOUR));
  assert.ok(isDue(ran, 6, T0 + 6 * HOUR));
});

test("backoff after failures: 30 min, 1 h, 2 h … capped at the interval", () => {
  assert.equal(retryDelayMs(1, 24), 30 * MINUTE);
  assert.equal(retryDelayMs(2, 24), HOUR);
  assert.equal(retryDelayMs(3, 24), 2 * HOUR);
  assert.equal(retryDelayMs(10, 24), 24 * HOUR);
  assert.equal(retryDelayMs(10, 6), 6 * HOUR);
  const failed: SchedulerState = { failures: 1, lastRunAt: iso(T0) };
  assert.ok(isDue(failed, 24, T0 + 30 * MINUTE));
  assert.ok(!isDue(failed, 24, T0 + 29 * MINUTE));
});

test("full catalog at most weekly, even with a 6 h interval", () => {
  assert.ok(catalogDue({ failures: 0 }, 6, T0));
  const s: SchedulerState = { failures: 0, lastCatalogRunAt: iso(T0) };
  assert.ok(!catalogDue(s, 6, T0 + 24 * HOUR));
  assert.ok(catalogDue(s, 6, T0 + 168 * HOUR));
});

test("organization backoff: 6 h, 12 h … 7 days; success clears it", () => {
  const c = (n: number): OrganizationCheck => ({
    organizationId: "x",
    lastCheckedAt: iso(T0),
    complete: false,
    resultCount: 0,
    warnings: [],
    failureCount: n,
  });
  assert.ok(!organizationInBackoff(undefined, T0));
  assert.ok(!organizationInBackoff(c(0), T0));
  assert.ok(organizationInBackoff(c(1), T0 + 5 * HOUR));
  assert.ok(!organizationInBackoff(c(1), T0 + 6 * HOUR));
  assert.ok(organizationInBackoff(c(2), T0 + 11 * HOUR));
  assert.ok(organizationInBackoff(c(30), T0 + 6 * 24 * HOUR));
  assert.ok(!organizationInBackoff(c(30), T0 + 7 * 24 * HOUR));
});

test("afterRun keeps last success and counts failures", () => {
  let s: SchedulerState = { failures: 0 };
  s = afterRun(s, { ok: true, at: iso(T0), catalog: true });
  assert.deepEqual(s, {
    failures: 0,
    lastRunAt: iso(T0),
    lastSuccessAt: iso(T0),
    lastCatalogRunAt: iso(T0),
  });
  s = afterRun(s, {
    ok: false,
    at: iso(T0 + HOUR),
    catalog: false,
    error: "x",
  });
  assert.equal(s.failures, 1);
  assert.equal(s.lastSuccessAt, iso(T0));
  assert.equal(s.lastError, "x");
  s = afterRun(s, { ok: true, at: iso(T0 + 2 * HOUR), catalog: false });
  assert.equal(s.failures, 0);
  assert.equal(s.lastError, undefined);
  assert.equal(s.lastCatalogRunAt, iso(T0));
});

function cand(id: string, x: Partial<UpdateCandidate> = {}): UpdateCandidate {
  return {
    id,
    familyId: "f",
    candidateVersionId: `doc:${id}`,
    confidence: 80,
    reasons: [],
    status: "pending",
    detectedAt: iso(T0),
    libraryId: 1,
    itemKey: "AAAA1111",
    documentId: id,
    kind: "full-guideline",
    ...x,
  } as UpdateCandidate;
}

function doc(
  id: string,
  x: Partial<DiscoveredDocument> = {},
): DiscoveredDocument {
  return {
    id,
    organizationIds: ["int.esc"],
    title: `Guideline ${id}`,
    pubTypes: [],
    relevance: "guideline",
    kind: "full-guideline",
    publicationStatus: "final",
    classificationReasons: [],
    evidence: [],
    firstSeenAt: iso(T0),
    lastSeenAt: iso(T0),
    ...x,
  } as DiscoveredDocument;
}

test("candidates to notify: pending, not yet notified, drafts optional", () => {
  const list = [
    cand("a", { confidence: 70 }),
    cand("b", { confidence: 90 }),
    cand("c", { status: "rejected" }),
    cand("d", { kind: "draft" }),
    cand("e"),
  ];
  const notified = new Set(["cand:e"]);
  assert.deepEqual(
    candidatesToNotify(list, notified, { trackDrafts: true }).map((c) => c.id),
    ["b", "d", "a"],
  );
  assert.deepEqual(
    candidatesToNotify(list, notified, { trackDrafts: false }).map((c) => c.id),
    ["b", "a"],
  );
});

test("new catalog guidelines: only new, only known organizations, not related", () => {
  const before = {
    documentIds: new Set(["pmid:1"]),
    checkedOrganizations: new Set(["int.esc"]),
  };
  const after = [
    doc("pmid:1"),
    doc("pmid:2"),
    doc("pmid:3", { organizationIds: ["int.kdigo"] }), // first fill
    doc("pmid:4", { relevance: "related" }),
    doc("pmid:5", { kind: "corrigendum" }),
    doc("pmid:6", { publicationStatus: "draft" }),
    doc("pmid:7"),
  ];
  const notified = new Set(["doc:pmid:7"]);
  assert.deepEqual(
    newCatalogGuidelines(before, after, notified, { trackDrafts: true }).map(
      (d) => d.id,
    ),
    ["pmid:2", "pmid:6"],
  );
  assert.deepEqual(
    newCatalogGuidelines(before, after, notified, { trackDrafts: false }).map(
      (d) => d.id,
    ),
    ["pmid:2"],
  );
});

// ---- storage ----

test("schema 4 files migrate to 5 with empty scheduler state", () => {
  const v4: Record<string, unknown> = {
    ...createEmptyStore(),
    schemaVersion: 4,
  };
  delete v4.scheduler;
  delete v4.notified;
  const m = validateAndMigrate(v4);
  assert.equal(m.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.deepEqual(m.scheduler, { failures: 0 });
  assert.deepEqual(m.notified, []);
  assert.throws(
    () =>
      validateAndMigrate({
        ...createEmptyStore(),
        scheduler: { failures: -1 },
      }),
    SchemaError,
  );
});

// ---- Scheduler with fakes ----

class FakeRepo implements SchedulerRepo {
  isWritable = true;
  state: SchedulerState = { failures: 0 };
  notified = new Set<string>();
  tracked: TrackedItem[] = [
    {
      libraryId: 1,
      itemKey: "AAAA1111",
      title: "ESC AF 2020",
      trackedAt: iso(T0),
    },
  ];
  candidates: UpdateCandidate[] = [];
  docs: DiscoveredDocument[] = [doc("pmid:1")];
  checks: OrganizationCheck[] = [
    {
      organizationId: "int.esc",
      lastCheckedAt: iso(T0 - 48 * HOUR),
      lastSuccessfulCheckAt: iso(T0 - 48 * HOUR),
      complete: true,
      resultCount: 1,
      warnings: [],
    },
  ];
  history: CheckHistoryEntry[] = [];
  getSchedulerState() {
    return { ...this.state };
  }
  async setSchedulerState(s: SchedulerState) {
    this.state = { ...s };
  }
  listNotified() {
    return new Set(this.notified);
  }
  async markNotified(keys: string[]) {
    for (const k of keys) this.notified.add(k);
  }
  listTracked() {
    return this.tracked;
  }
  listCandidates() {
    return this.candidates;
  }
  listDiscovered() {
    return this.docs;
  }
  listOrganizationChecks() {
    return this.checks;
  }
  async addCheckHistory(e: CheckHistoryEntry) {
    this.history.push(e);
  }
}

const ORGS = [
  { id: "int.esc", shortName: "ESC", status: "configured" },
  { id: "int.kdigo", shortName: "KDIGO", status: "configured" },
] as unknown as Organization[];

function harness(over: Partial<SchedulerSettings> = {}) {
  let now = T0;
  const timers: Array<{ fn: () => void; ms: number; id: number }> = [];
  let nextId = 1;
  const repo = new FakeRepo();
  const notices: Notice[] = [];
  const calls: string[] = [];
  const h = {
    repo,
    notices,
    calls,
    timers,
    busy: false,
    cancelled: 0,
    catalogResult: undefined as CatalogRunResult | undefined | "throw",
    updateResult: undefined as UpdateCheckSummary | undefined | "throw",
    onCatalog: undefined as undefined | (() => void),
    onUpdate: undefined as undefined | (() => void),
    settings: {
      enabled: true,
      intervalHours: 24,
      notify: true,
      trackDrafts: true,
      autoDownloadPdf: false,
      ...over,
    } as SchedulerSettings,
    advance(ms: number) {
      now += ms;
    },
    get now() {
      return now;
    },
  };
  h.catalogResult = {
    status: "finished",
    results: ORGS.map((o) => ({ organizationId: o.id, ok: true })),
  };
  h.updateResult = {
    status: "finished",
    items: [],
    catalogErrors: [],
    catalogOrganizations: 1,
    failedOrganizations: [],
  };
  const s = new Scheduler({
    now: () => new Date(now),
    setTimer: (fn, ms) => {
      const id = nextId++;
      timers.push({ fn, ms, id });
      return id;
    },
    clearTimer: (id) => {
      const i = timers.findIndex((t) => t.id === id);
      if (i >= 0) timers.splice(i, 1);
    },
    settings: () => h.settings,
    repo: () => repo,
    busy: () => h.busy,
    organizations: () => ORGS,
    runCatalog: async (orgs) => {
      calls.push(`catalog:${orgs.map((o) => o.id).join(",")}`);
      h.onCatalog?.();
      if (h.catalogResult === "throw") throw new Error("network down");
      return h.catalogResult;
    },
    runUpdate: async (refresh) => {
      calls.push(`update:${refresh}`);
      h.onUpdate?.();
      if (h.updateResult === "throw") throw new Error("network down");
      return h.updateResult;
    },
    downloadPdfs: async () => {
      calls.push("pdf");
    },
    cancelJobs: () => {
      h.cancelled++;
    },
    notify: (n) => notices.push(n),
  });
  return { s, h };
}

test("start waits for the startup delay; ticks re-arm every 15 min", async () => {
  const { s, h } = harness();
  s.start();
  assert.equal(h.timers.length, 1);
  assert.equal(h.timers[0].ms, STARTUP_DELAY_MS);
  s.start(); // idempotent
  assert.equal(h.timers.length, 1);
  assert.equal(await s.tick(), "ok");
  assert.equal(h.timers.at(-1)!.ms, TICK_MS);
  s.stop();
  assert.equal(h.timers.length, 0);
});

test("overdue run: catalog, then update without second refresh; state stored", async () => {
  const { s, h } = harness();
  assert.equal(await s.runIfDue(), "ok");
  assert.deepEqual(h.calls, ["catalog:int.esc,int.kdigo", "update:false"]);
  assert.equal(h.repo.state.failures, 0);
  assert.equal(h.repo.state.lastRunAt, iso(T0));
  assert.equal(h.repo.state.lastCatalogRunAt, iso(T0));
  assert.equal(h.repo.history.at(-1)!.providerId, "scheduler");
  assert.equal(h.repo.history.at(-1)!.success, true);
  // Not due again until the interval has passed.
  h.advance(23 * HOUR);
  assert.equal(await s.runIfDue(), "not-due");
  h.advance(HOUR);
  h.calls.length = 0;
  assert.equal(await s.runIfDue(), "ok");
  // The catalog is weekly: only tracked items (with their own refresh).
  assert.deepEqual(h.calls, ["update:true"]);
});

test("disabled, busy and read-only stores do not run", async () => {
  const { s, h } = harness({ enabled: false });
  assert.equal(await s.runIfDue(), "skipped-disabled");
  h.settings.enabled = true;
  h.busy = true;
  assert.equal(await s.runIfDue(), "skipped-busy");
  h.busy = false;
  h.repo.isWritable = false;
  assert.equal(await s.runIfDue(), "skipped-busy");
  assert.deepEqual(h.calls, []);
  assert.equal(h.repo.state.lastRunAt, undefined);
});

test("a user job started between steps makes the run step aside", async () => {
  const { s, h } = harness();
  h.onCatalog = () => {
    h.busy = true;
  };
  assert.equal(await s.run(), "skipped-busy");
  assert.deepEqual(h.calls, ["catalog:int.esc,int.kdigo"]);
  // Nothing recorded: it is retried at the next wake-up.
  assert.equal(h.repo.state.lastRunAt, undefined);
});

test("no overlapping runs", async () => {
  const { s } = harness();
  const first = s.run(); // suspended at its first await
  assert.equal(await s.run(), "skipped-busy");
  assert.equal(await first, "ok");
});

test("all sources failing counts as a failure, with backoff and one notice after 3", async () => {
  const { s, h } = harness();
  h.catalogResult = {
    status: "finished",
    results: ORGS.map((o) => ({ organizationId: o.id, ok: false })),
  };
  h.updateResult = {
    status: "finished",
    items: [],
    catalogErrors: [],
    catalogOrganizations: 1,
    failedOrganizations: ["int.esc"],
  };
  assert.equal(await s.run(), "failed");
  assert.equal(h.repo.state.failures, 1);
  assert.match(h.repo.state.lastError!, /catalog: int.esc, int.kdigo/);
  assert.equal(h.repo.history.at(-1)!.success, false);
  // Retry after 30 minutes, not 24 hours.
  h.advance(30 * MINUTE);
  assert.equal(await s.runIfDue(), "failed");
  h.advance(HOUR);
  assert.equal(await s.runIfDue(), "failed");
  assert.equal(h.repo.state.failures, 3);
  assert.equal(h.notices.filter((n) => n.kind === "failing").length, 1);
  h.advance(2 * HOUR);
  assert.equal(await s.runIfDue(), "failed");
  assert.equal(h.notices.filter((n) => n.kind === "failing").length, 1);
});

test("an exception is a failure, never a success", async () => {
  const { s, h } = harness();
  h.updateResult = "throw";
  assert.equal(await s.run(), "failed");
  assert.equal(h.repo.state.failures, 1);
  assert.equal(h.repo.state.lastSuccessAt, undefined);
  assert.match(h.repo.state.lastError!, /network down/);
});

test("one failing source does not fail the run; its backoff expires", async () => {
  const { s, h } = harness();
  h.catalogResult = {
    status: "finished",
    results: [
      { organizationId: "int.esc", ok: true },
      { organizationId: "int.kdigo", ok: false },
    ],
  };
  assert.equal(await s.run(), "ok");
  assert.match(h.repo.history.at(-1)!.message!, /int.kdigo/);
  h.repo.checks.push({
    organizationId: "int.kdigo",
    lastCheckedAt: iso(T0),
    complete: false,
    resultCount: 0,
    warnings: [],
    error: "timeout",
    failureCount: 1,
  });
  // A week later the catalog is due again and the 6 h backoff is long over.
  h.calls.length = 0;
  h.advance(168 * HOUR);
  await s.runIfDue();
  assert.equal(h.calls[0], "catalog:int.esc,int.kdigo");
});

test("organizations in backoff are left out of the catalog run", async () => {
  const { s, h } = harness();
  h.repo.checks.push({
    organizationId: "int.kdigo",
    lastCheckedAt: iso(T0 - HOUR),
    complete: false,
    resultCount: 0,
    warnings: [],
    error: "timeout",
    failureCount: 1,
  });
  await s.run();
  assert.equal(h.calls[0], "catalog:int.esc");
  assert.match(h.repo.history.at(-1)!.message!, /1 sources in backoff/);
});

test("notices: new candidates and new catalog guidelines, each once", async () => {
  const { s, h } = harness();
  // Before the first automatic run the user already saw candidate "old".
  h.repo.candidates = [cand("old")];
  h.onUpdate = () => {
    h.repo.candidates = [cand("old"), cand("pmid:9", { confidence: 88 })];
    h.repo.docs = [doc("pmid:1"), doc("pmid:9"), doc("pmid:10")];
  };
  await s.run();
  const kinds = h.notices.map((n) => n.kind);
  assert.deepEqual(kinds, ["candidates", "catalog"]);
  const c = h.notices[0] as Extract<Notice, { kind: "candidates" }>;
  assert.deepEqual(
    c.candidates.map((x) => x.id),
    ["pmid:9"],
  );
  // The candidate's document is not announced twice.
  const d = h.notices[1] as Extract<Notice, { kind: "catalog" }>;
  assert.deepEqual(
    d.documents.map((x) => x.id),
    ["pmid:10"],
  );
  // Second run: nothing new, nothing notified.
  h.notices.length = 0;
  h.advance(24 * HOUR);
  await s.runIfDue();
  assert.deepEqual(h.notices, []);
});

test("notifications off: findings are still marked, not replayed later", async () => {
  const { s, h } = harness({ notify: false });
  h.onUpdate = () => {
    h.repo.candidates = [cand("pmid:9")];
  };
  await s.run();
  assert.deepEqual(h.notices, []);
  assert.ok(h.repo.notified.has("cand:pmid:9"));
  h.settings.notify = true;
  h.advance(24 * HOUR);
  await s.runIfDue();
  assert.deepEqual(h.notices, []);
});

test("auto PDF only when switched on and the run succeeded", async () => {
  const { s, h } = harness({ autoDownloadPdf: true });
  await s.run();
  assert.ok(h.calls.includes("pdf"));
  const b = harness({ autoDownloadPdf: true });
  b.h.updateResult = "throw";
  await b.s.run();
  assert.ok(!b.h.calls.includes("pdf"));
  const c = harness();
  await c.s.run();
  assert.ok(!c.h.calls.includes("pdf"));
});

test("stop during a run cancels the job and records nothing", async () => {
  const { s, h } = harness();
  h.onCatalog = () => s.stop();
  assert.equal(await s.run(), "stopped");
  assert.equal(h.cancelled, 1);
  assert.equal(h.repo.state.lastRunAt, undefined);
  assert.deepEqual(h.timers, []);
  assert.equal(await s.run(), "stopped");
});

test("status: next due time follows the state; off when disabled", () => {
  const { s, h } = harness();
  h.repo.state = { failures: 0, lastRunAt: iso(T0) };
  assert.equal(s.status().nextDueAt, T0 + 24 * HOUR);
  h.settings.enabled = false;
  assert.equal(s.status().nextDueAt, undefined);
  assert.equal(s.status().enabled, false);
});

test("repository: failure count per organization and notified keys persist", async () => {
  const { JsonStorage, storagePaths } =
    await import("../../src/storage/jsonStorage.ts");
  const { TrackingRepository } =
    await import("../../src/storage/repository.ts");
  const { MemoryFs, join } = await import("./memoryFs.ts");
  const fs = new MemoryFs();
  const paths = storagePaths("/data/zgt", join);
  const open = async () => {
    const r = new TrackingRepository(
      new JsonStorage(fs, paths, () => new Date(T0)),
    );
    await r.init();
    return r;
  };
  const repo = await open();
  const check = (error?: string): OrganizationCheck => ({
    organizationId: "int.esc",
    lastCheckedAt: iso(T0),
    complete: !error,
    resultCount: 0,
    warnings: [],
    ...(error ? { error } : { lastSuccessfulCheckAt: iso(T0) }),
  });
  await repo.applyDiscovery([], check("timeout"));
  await repo.applyDiscovery([], check("timeout"));
  assert.equal(repo.getOrganizationCheck("int.esc")!.failureCount, 2);
  await repo.applyDiscovery([], check());
  assert.equal(repo.getOrganizationCheck("int.esc")!.failureCount, 0);
  await repo.markNotified(["cand:a", "cand:a", "doc:b"]);
  await repo.setSchedulerState({ failures: 2, lastRunAt: iso(T0) });
  assert.ok(repo.isWritable);
  const again = await open();
  assert.deepEqual([...again.listNotified()], ["cand:a", "doc:b"]);
  assert.equal(again.getSchedulerState().failures, 2);
});
