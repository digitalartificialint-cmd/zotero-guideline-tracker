/**
 * Automatic checks while Zotero is open (AGENTS §11, Phase 7).
 *
 * A timer wakes up every TICK_MS (first time STARTUP_DELAY_MS after start)
 * and runs a check when one is due: an overdue check right after startup,
 * then every interval, with backoff after failures. One run at a time; a run
 * never starts while the user's own catalog update, update check or PDF
 * download is running. Everything Zotero-specific is injected, so this
 * class is tested in Node.
 */
import type { Organization } from "../catalog/types.ts";
import type {
  CheckHistoryEntry,
  DiscoveredDocument,
  OrganizationCheck,
  SchedulerState,
  TrackedItem,
  UpdateCandidate,
} from "../core/models.ts";
import {
  FAILURE_NOTICE_AFTER,
  STARTUP_DELAY_MS,
  TICK_MS,
  afterRun,
  candidateKey,
  candidatesToNotify,
  catalogDue,
  documentKey,
  failureKey,
  isDue,
  newCatalogGuidelines,
  nextDueAt,
  normalizeInterval,
  organizationInBackoff,
} from "../core/schedule.ts";
import type { UpdateCheckSummary } from "./updateService.ts";

export interface SchedulerSettings {
  /** Tracking and automatic checks both switched on. */
  enabled: boolean;
  intervalHours: number;
  notify: boolean;
  trackDrafts: boolean;
  autoDownloadPdf: boolean;
}

export interface SchedulerRepo {
  readonly isWritable: boolean;
  getSchedulerState(): SchedulerState;
  setSchedulerState(s: SchedulerState): Promise<void>;
  listNotified(): Set<string>;
  markNotified(keys: string[]): Promise<void>;
  listTracked(): TrackedItem[];
  listCandidates(): UpdateCandidate[];
  listDiscovered(): DiscoveredDocument[];
  listOrganizationChecks(): OrganizationCheck[];
  addCheckHistory(e: CheckHistoryEntry): Promise<void>;
}

export interface CatalogRunResult {
  status: "finished" | "cancelled";
  results: Array<{ organizationId: string; ok: boolean }>;
}

export type Notice =
  | {
      kind: "candidates";
      candidates: UpdateCandidate[];
      tracked: TrackedItem[];
      documents: DiscoveredDocument[];
    }
  | { kind: "catalog"; documents: DiscoveredDocument[] }
  | { kind: "failing"; failures: number; error?: string };

export interface SchedulerDeps {
  now(): Date;
  setTimer(fn: () => void, ms: number): unknown;
  clearTimer(handle: unknown): void;
  settings(): SchedulerSettings;
  repo(): SchedulerRepo | undefined;
  /** True while a user-started job is running. */
  busy(): boolean;
  /** Organizations with an automatic source. */
  organizations(): Organization[];
  /** Undefined = could not start (busy, store not writable). */
  runCatalog(orgs: Organization[]): Promise<CatalogRunResult | undefined>;
  runUpdate(refreshCatalog: boolean): Promise<UpdateCheckSummary | undefined>;
  downloadPdfs(): Promise<unknown>;
  cancelJobs(): void;
  notify(n: Notice): void;
  log?(message: string, error?: unknown): void;
}

export type RunOutcome =
  "ok" | "failed" | "skipped-busy" | "skipped-disabled" | "not-due" | "stopped";

export interface SchedulerStatus {
  enabled: boolean;
  running: boolean;
  intervalHours: number;
  state?: SchedulerState;
  /** Epoch ms of the next run; 0 = at the next wake-up. */
  nextDueAt?: number;
}

export class Scheduler {
  private readonly deps: SchedulerDeps;
  private timer: unknown;
  private started = false;
  private stopped = false;
  private running = false;

  constructor(deps: SchedulerDeps) {
    this.deps = deps;
  }

  get isRunning(): boolean {
    return this.running;
  }

  start(): void {
    if (this.started) return;
    this.started = true;
    this.stopped = false;
    this.schedule(STARTUP_DELAY_MS);
  }

  /** Clear the timer and cancel a running automatic job. */
  stop(): void {
    this.stopped = true;
    this.started = false;
    if (this.timer !== undefined) this.deps.clearTimer(this.timer);
    this.timer = undefined;
    if (this.running) this.deps.cancelJobs();
  }

  status(): SchedulerStatus {
    const s = this.deps.settings();
    const repo = this.deps.repo();
    const state = repo?.getSchedulerState();
    const intervalHours = normalizeInterval(s.intervalHours);
    return {
      enabled: s.enabled,
      running: this.running,
      intervalHours,
      state,
      nextDueAt:
        s.enabled && state ? nextDueAt(state, intervalHours) : undefined,
    };
  }

  private schedule(ms: number): void {
    if (this.stopped) return;
    if (this.timer !== undefined) this.deps.clearTimer(this.timer);
    this.timer = this.deps.setTimer(() => {
      this.timer = undefined;
      void this.tick();
    }, ms);
  }

  /** One wake-up: run if due, then sleep again. */
  async tick(): Promise<RunOutcome> {
    let outcome: RunOutcome = "not-due";
    try {
      outcome = await this.runIfDue();
    } catch (e) {
      this.deps.log?.("scheduler tick failed", e);
    } finally {
      this.schedule(TICK_MS);
    }
    return outcome;
  }

  async runIfDue(): Promise<RunOutcome> {
    const s = this.deps.settings();
    if (!s.enabled) return "skipped-disabled";
    const repo = this.deps.repo();
    if (!repo?.isWritable) return "skipped-busy";
    const state = repo.getSchedulerState();
    if (!isDue(state, s.intervalHours, this.deps.now().getTime()))
      return "not-due";
    return this.run();
  }

  /** Run now (ignores the interval, not the busy and enabled checks). */
  async run(): Promise<RunOutcome> {
    if (this.stopped) return "stopped";
    if (this.running || this.deps.busy()) return "skipped-busy";
    const repo = this.deps.repo();
    if (!repo?.isWritable) return "skipped-busy";
    this.running = true;
    try {
      return await this.runInner(repo);
    } finally {
      this.running = false;
    }
  }

  private async runInner(repo: SchedulerRepo): Promise<RunOutcome> {
    const s = this.deps.settings();
    const startedAt = this.deps.now();
    const at = startedAt.toISOString();
    let state = repo.getSchedulerState();

    // The first automatic run must not announce what the user already saw.
    if (!state.lastRunAt) {
      await repo.markNotified(
        repo
          .listCandidates()
          .filter((c) => c.status === "pending")
          .map(candidateKey),
      );
    }

    const checks = new Map(
      repo.listOrganizationChecks().map((c) => [c.organizationId, c]),
    );
    const before = {
      documentIds: new Set(repo.listDiscovered().map((d) => d.id)),
      checkedOrganizations: new Set(
        [...checks.values()]
          .filter((c) => c.lastSuccessfulCheckAt)
          .map((c) => c.organizationId),
      ),
    };

    const problems: string[] = [];
    let ok = true;
    let catalogRan = false;
    try {
      // 1. Full catalog, at most weekly, skipping sources in backoff.
      if (catalogDue(state, s.intervalHours, startedAt.getTime())) {
        const all = this.deps.organizations();
        const orgs = all.filter(
          (o) => !organizationInBackoff(checks.get(o.id), startedAt.getTime()),
        );
        const skipped = all.length - orgs.length;
        if (skipped) problems.push(`${skipped} sources in backoff`);
        const r = await this.deps.runCatalog(orgs);
        if (this.stopped) return "stopped";
        if (!r) {
          if (orgs.length) return "skipped-busy";
        } else {
          if (r.status === "cancelled") return "stopped";
          catalogRan = true;
          const failed = r.results.filter((x) => !x.ok);
          if (failed.length)
            problems.push(
              `catalog: ${failed.map((x) => x.organizationId).join(", ")}`,
            );
          if (r.results.length && failed.length === r.results.length)
            ok = false;
        }
      }

      // 2. Tracked guidelines.
      if (repo.listTracked().length) {
        if (this.deps.busy()) return "skipped-busy";
        const u = await this.deps.runUpdate(!catalogRan);
        if (this.stopped) return "stopped";
        if (!u) return "skipped-busy";
        if (u.status === "cancelled") return "stopped";
        const failed = u.failedOrganizations ?? [];
        if (failed.length) problems.push(`sources: ${failed.join(", ")}`);
        if (u.catalogOrganizations && failed.length === u.catalogOrganizations)
          ok = false;
      }

      // 3. Permitted full-text PDFs, only when the user switched this on.
      if (ok && s.autoDownloadPdf && !this.deps.busy()) {
        try {
          await this.deps.downloadPdfs();
        } catch (e) {
          problems.push(`pdf: ${errorText(e)}`);
        }
        if (this.stopped) return "stopped";
      }
    } catch (e) {
      if (this.stopped) return "stopped";
      this.deps.log?.("automatic check failed", e);
      ok = false;
      problems.push(errorText(e));
    }

    // 4. Notifications, each finding once.
    await this.notifyFindings(repo, s, before);

    state = afterRun(state, {
      ok,
      at,
      catalog: catalogRan,
      error: ok ? undefined : problems.join("; ") || "failed",
    });
    await repo.setSchedulerState(state);
    await repo.addCheckHistory({
      id: `scheduler-${at}`,
      startedAt: at,
      finishedAt: this.deps.now().toISOString(),
      providerId: "scheduler",
      success: ok,
      message: problems.join("; ") || undefined,
    });
    if (!ok && state.failures === FAILURE_NOTICE_AFTER) {
      const key = failureKey(state);
      if (s.notify && !repo.listNotified().has(key))
        this.deps.notify({
          kind: "failing",
          failures: state.failures,
          error: state.lastError,
        });
      await repo.markNotified([key]);
    }
    return ok ? "ok" : "failed";
  }

  private async notifyFindings(
    repo: SchedulerRepo,
    s: SchedulerSettings,
    before: { documentIds: Set<string>; checkedOrganizations: Set<string> },
  ): Promise<void> {
    const notified = repo.listNotified();
    const docs = repo.listDiscovered();
    const cands = candidatesToNotify(repo.listCandidates(), notified, s);
    const fresh = newCatalogGuidelines(before, docs, notified, s);
    // Candidates are announced as such, not again as catalog news.
    const candDocs = new Set(cands.map((c) => c.documentId));
    const catalogNews = fresh.filter((d) => !candDocs.has(d.id));
    if (s.notify && cands.length)
      this.deps.notify({
        kind: "candidates",
        candidates: cands,
        tracked: repo.listTracked(),
        documents: docs,
      });
    if (s.notify && catalogNews.length)
      this.deps.notify({ kind: "catalog", documents: catalogNews });
    // Marked even when notifications are off, so switching them on later
    // does not replay old findings.
    const keys = [...cands.map(candidateKey), ...fresh.map(documentKey)];
    if (keys.length) await repo.markNotified(keys);
  }
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
