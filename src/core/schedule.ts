/**
 * Pure scheduling policy (AGENTS §11): when the next automatic check is due,
 * backoff after failures, which organizations to skip for now, and which
 * findings still need a notification. No Zotero or timer code here.
 */
import type {
  DiscoveredDocument,
  OrganizationCheck,
  SchedulerState,
  UpdateCandidate,
} from "./models.ts";

export const HOUR = 3_600_000;
export const MINUTE = 60_000;

/** Allowed check intervals (hours). */
export const INTERVALS = [6, 12, 24, 168] as const;
export const DEFAULT_INTERVAL = 24;
/** First look after Zotero starts, so startup is not slowed down. */
export const STARTUP_DELAY_MS = 2 * MINUTE;
/** How often the timer wakes up to see whether a run is due. */
export const TICK_MS = 15 * MINUTE;
/** The full catalog is refreshed at most this often (be polite to sources). */
export const CATALOG_MIN_INTERVAL_H = 168;
/** First retry after a failed run; doubles, capped at the interval. */
export const RETRY_BASE_MS = 30 * MINUTE;
/** Organization backoff: first skip window and cap. */
export const ORG_BACKOFF_BASE_MS = 6 * HOUR;
export const ORG_BACKOFF_MAX_MS = 7 * 24 * HOUR;
/** Notify once when this many runs in a row have failed. */
export const FAILURE_NOTICE_AFTER = 3;

export function normalizeInterval(hours: unknown): number {
  const n = Number(hours);
  return (INTERVALS as readonly number[]).includes(n) ? n : DEFAULT_INTERVAL;
}

function time(iso: string | undefined): number | undefined {
  if (!iso) return undefined;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? undefined : t;
}

/** Delay before retrying after `failures` failed runs in a row. */
export function retryDelayMs(failures: number, intervalHours: number): number {
  const interval = normalizeInterval(intervalHours) * HOUR;
  if (failures <= 0) return interval;
  const backoff = RETRY_BASE_MS * 2 ** Math.min(failures - 1, 20);
  return Math.min(backoff, interval);
}

/**
 * When the next automatic run is due (ms). A run that never happened is due
 * at once (an overdue check right after startup).
 */
export function nextDueAt(
  state: SchedulerState,
  intervalHours: number,
): number {
  const last = time(state.lastRunAt);
  if (last === undefined) return 0;
  return last + retryDelayMs(state.failures, intervalHours);
}

export function isDue(
  state: SchedulerState,
  intervalHours: number,
  now: number,
): boolean {
  return now >= nextDueAt(state, intervalHours);
}

/** Whether this run should also refresh the whole catalog. */
export function catalogDue(
  state: SchedulerState,
  intervalHours: number,
  now: number,
): boolean {
  const last = time(state.lastCatalogRunAt);
  if (last === undefined) return true;
  const every = Math.max(
    normalizeInterval(intervalHours),
    CATALOG_MIN_INTERVAL_H,
  );
  return now >= last + every * HOUR;
}

/**
 * Skip an organization whose last checks failed until its backoff window
 * has passed (6 h, 12 h, 24 h … up to 7 days). One failing source never
 * stops the others.
 */
export function organizationInBackoff(
  check: OrganizationCheck | undefined,
  now: number,
): boolean {
  const n = check?.failureCount ?? 0;
  if (!check || n <= 0) return false;
  const last = time(check.lastCheckedAt);
  if (last === undefined) return false;
  const wait = Math.min(
    ORG_BACKOFF_BASE_MS * 2 ** Math.min(n - 1, 20),
    ORG_BACKOFF_MAX_MS,
  );
  return now < last + wait;
}

/** State after a run. `ok: false` counts towards backoff. */
export function afterRun(
  state: SchedulerState,
  r: { ok: boolean; at: string; catalog: boolean; error?: string },
): SchedulerState {
  const next: SchedulerState = {
    ...state,
    lastRunAt: r.at,
    failures: r.ok ? 0 : state.failures + 1,
  };
  if (r.ok) {
    next.lastSuccessAt = r.at;
    delete next.lastError;
  } else if (r.error) next.lastError = r.error;
  if (r.catalog) next.lastCatalogRunAt = r.at;
  return next;
}

// ---- notifications ----

export const candidateKey = (c: { id: string }) => `cand:${c.id}`;
export const documentKey = (d: { id: string }) => `doc:${d.id}`;
export const failureKey = (s: SchedulerState) =>
  `fail:${s.lastSuccessAt ?? "never"}`;

/**
 * Pending candidates nobody has been told about yet. Drafts are left out
 * when the user does not follow drafts; a draft never replaces a final
 * version, so it is never more than a notice anyway.
 */
export function candidatesToNotify(
  candidates: UpdateCandidate[],
  notified: Set<string>,
  opts: { trackDrafts: boolean },
): UpdateCandidate[] {
  return candidates
    .filter((c) => c.status === "pending")
    .filter((c) => opts.trackDrafts || c.kind !== "draft")
    .filter((c) => !notified.has(candidateKey(c)))
    .sort((a, b) => b.confidence - a.confidence);
}

const NOTIFY_KINDS = new Set([
  "full-guideline",
  "focused-update",
  "consensus",
  "executive-summary",
  "draft",
  "unknown",
]);

/**
 * Guidelines that appeared in the catalog during this run. Organizations
 * filled for the first time are left out, so the first catalog update does
 * not produce hundreds of notices.
 */
export function newCatalogGuidelines(
  before: { documentIds: Set<string>; checkedOrganizations: Set<string> },
  after: DiscoveredDocument[],
  notified: Set<string>,
  opts: { trackDrafts: boolean },
): DiscoveredDocument[] {
  return after.filter(
    (d) =>
      d.relevance === "guideline" &&
      !before.documentIds.has(d.id) &&
      d.organizationIds.length > 0 &&
      d.organizationIds.every((o) => before.checkedOrganizations.has(o)) &&
      NOTIFY_KINDS.has(d.kind ?? "unknown") &&
      (opts.trackDrafts ||
        (d.kind !== "draft" && d.publicationStatus !== "draft")) &&
      !notified.has(documentKey(d)),
  );
}
