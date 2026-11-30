/**
 * Zotero glue for the Scheduler: preferences, timers, the plugin's jobs in
 * quiet mode and the notification popups. Started in onStartup, stopped in
 * onShutdown (timer cleared, running job cancelled).
 */
import { CATALOG } from "../catalog/catalogData.ts";
import { configuredOrganizations } from "../catalog/catalog.ts";
import type { DiscoveredDocument } from "../core/models.ts";
import { normalizeInterval } from "../core/schedule.ts";
import { getString } from "../platform/l10n.ts";
import { getPref } from "../platform/prefs.ts";
import {
  cancelCatalogUpdate,
  getCatalogRepository,
  isCatalogUpdateRunning,
  runCatalogUpdateQuiet,
} from "./catalogService.ts";
import {
  cancelPdfDownload,
  downloadMissingPdfs,
  isPdfDownloadRunning,
} from "./pdfService.ts";
import { Scheduler } from "./scheduler.ts";
import type { Notice, SchedulerStatus } from "./scheduler.ts";
import {
  cancelUpdateCheck,
  isUpdateCheckRunning,
  runUpdateCheck,
} from "./updateActions.ts";
import { log, openPopup } from "../platform/plugin.ts";

const MAX_LINES = 3;
let scheduler: Scheduler | undefined;

function orgName(id: string): string {
  return CATALOG.organizations.find((o) => o.id === id)?.shortName ?? id;
}

function short(s: string, n = 90): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

function show(title: string, lines: string[], type: "default" | "fail") {
  const w = openPopup({
    closeOnClick: true,
    closeTime: -1,
  }).createLine({ text: title, type: type === "fail" ? "fail" : "success" });
  for (const l of lines) w.createLine({ text: l, type: "default" });
  w.show();
  w.startCloseTimer(type === "fail" ? 20000 : 15000);
}

function moreLine(total: number): string[] {
  return total > MAX_LINES
    ? [getString("sched-more", { args: { count: total - MAX_LINES } })]
    : [];
}

function docTitle(d: DiscoveredDocument): string {
  const y = d.publicationDate?.slice(0, 4);
  return short(y && !d.title.includes(y) ? `${d.title} (${y})` : d.title);
}

function showNotice(n: Notice): void {
  try {
    if (n.kind === "candidates") {
      const docs = new Map(n.documents.map((d) => [d.id, d]));
      const lines = n.candidates.slice(0, MAX_LINES).map((c) => {
        const t = n.tracked.find(
          (x) => x.libraryId === c.libraryId && x.itemKey === c.itemKey,
        );
        const d = c.documentId ? docs.get(c.documentId) : undefined;
        return getString("sched-candidate-line", {
          args: {
            tracked: short(t?.title ?? "?", 60),
            candidate: d ? docTitle(d) : c.candidateVersionId,
            score: Math.round(c.confidence),
          },
        });
      });
      show(
        getString("sched-candidates-title", {
          args: { count: n.candidates.length },
        }),
        [
          ...lines,
          ...moreLine(n.candidates.length),
          getString("sched-open-hint"),
        ],
        "default",
      );
    } else if (n.kind === "catalog") {
      const lines = n.documents.slice(0, MAX_LINES).map((d) =>
        getString("sched-catalog-line", {
          args: {
            org: d.organizationIds.map(orgName).join(", "),
            title: docTitle(d),
          },
        }),
      );
      show(
        getString("sched-catalog-title", {
          args: { count: n.documents.length },
        }),
        [
          ...lines,
          ...moreLine(n.documents.length),
          getString("sched-catalog-hint"),
        ],
        "default",
      );
    } else {
      show(
        getString("sched-failing", { args: { count: n.failures } }),
        n.error ? [short(n.error, 160)] : [],
        "fail",
      );
    }
  } catch (e) {
    log("scheduler notice failed", e);
  }
}

function build(): Scheduler {
  return new Scheduler({
    now: () => new Date(),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
    settings: () => ({
      enabled: !!getPref("trackingEnabled") && !!getPref("autoCheckEnabled"),
      intervalHours: normalizeInterval(getPref("checkIntervalHours")),
      notify: getPref("notifyEnabled") !== false,
      trackDrafts: getPref("trackDrafts") !== false,
      autoDownloadPdf: !!getPref("autoDownloadPdf"),
    }),
    repo: () => {
      const r = getCatalogRepository();
      return r?.isReady ? r : undefined;
    },
    busy: () =>
      isCatalogUpdateRunning() ||
      isUpdateCheckRunning() ||
      isPdfDownloadRunning(),
    organizations: () => configuredOrganizations(CATALOG),
    runCatalog: (orgs) => runCatalogUpdateQuiet(orgs),
    runUpdate: (refreshCatalog) =>
      runUpdateCheck(undefined, { quiet: true, refreshCatalog }),
    downloadPdfs: () =>
      downloadMissingPdfs(undefined, undefined, { quiet: true }),
    cancelJobs: () => {
      cancelCatalogUpdate();
      cancelUpdateCheck();
      cancelPdfDownload();
    },
    notify: showNotice,
    log: (m, e) => log(m, e instanceof Error ? e.message : e),
  });
}

export function startScheduler(): void {
  scheduler ??= build();
  scheduler.start();
}

export function stopScheduler(): void {
  scheduler?.stop();
  scheduler = undefined;
}

export function getSchedulerStatus(): SchedulerStatus | undefined {
  return scheduler?.status();
}

function fmt(ms: number): string {
  return new Date(ms).toLocaleString(Zotero.locale);
}

/** One or two sentences for the preferences pane and the dashboard. */
export function schedulerStatusText(): string {
  const st = getSchedulerStatus();
  if (!st?.enabled) return getString("sched-status-off");
  const parts: string[] = [];
  if (st.running) parts.push(getString("sched-status-running"));
  else if (st.nextDueAt !== undefined)
    parts.push(
      st.nextDueAt <= Date.now()
        ? getString("sched-status-soon")
        : getString("sched-status-next", { args: { next: fmt(st.nextDueAt) } }),
    );
  const last = st.state?.lastRunAt;
  parts.push(
    last
      ? getString("sched-status-last", {
          args: {
            last: fmt(Date.parse(last)),
            result: st.state!.failures
              ? getString("sched-result-failed", {
                  args: { count: st.state!.failures },
                })
              : getString("sched-result-ok"),
          },
        })
      : getString("sched-status-never"),
  );
  return parts.join(" ");
}

export function isSchedulerRunning(): boolean {
  return !!scheduler?.isRunning;
}
