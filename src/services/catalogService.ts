import { CATALOG } from "../catalog/catalogData.ts";
import { configuredOrganizations } from "../catalog/catalog.ts";
import type { TrackingRepository } from "../storage/repository.ts";
import { getString } from "../utils/locale";
import { getClients } from "./clients.ts";
import { DiscoveryBusyError, DiscoveryService } from "./discoveryService.ts";
import type { DiscoveryRunSummary } from "./discoveryService.ts";
import type { Organization } from "../catalog/types.ts";
import { notify } from "./notificationService.ts";

let repository: TrackingRepository | undefined;
let service: DiscoveryService | undefined;
let signal: { cancelled: boolean } | undefined;

const listeners = new Set<() => void>();

export function setCatalogRepository(repo: TrackingRepository | undefined) {
  repository = repo;
  service = undefined;
  if (!repo) listeners.clear();
}

export function getCatalogRepository(): TrackingRepository | undefined {
  return repository;
}

/** Called after every catalog update (success, failure or cancel). */
export function onCatalogUpdated(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function buildService(repo: TrackingRepository): DiscoveryService {
  const c = getClients();
  return new DiscoveryService({
    pubmed: c.pubmed,
    crossref: c.crossref,
    site: c.site,
    repository: repo,
    log: (m, e) => ztoolkit.log(m, e instanceof Error ? e.message : e),
  });
}

/** The shared discovery service (also used by update checks). */
export function getDiscoveryService(): DiscoveryService | undefined {
  if (!repository) return undefined;
  service ??= buildService(repository);
  return service;
}

export function isCatalogUpdateRunning(): boolean {
  return !!service?.isRunning;
}

export function cancelCatalogUpdate(): void {
  if (signal) signal.cancelled = true;
}

function emitCatalogUpdated(): void {
  for (const cb of listeners) {
    try {
      cb();
    } catch (e) {
      ztoolkit.log("catalog listener failed", e);
    }
  }
}

/**
 * Automatic catalog refresh: no progress window. Returns undefined when the
 * store is not writable or another catalog update is running.
 */
export async function runCatalogUpdateQuiet(
  orgs: Organization[],
): Promise<DiscoveryRunSummary | undefined> {
  if (!repository?.isReady || repository.loadOutcome?.status === "read-only")
    return undefined;
  service ??= buildService(repository);
  if (service.isRunning || !orgs.length) return undefined;
  signal = { cancelled: false };
  try {
    return await service.run(orgs, { signal });
  } finally {
    signal = undefined;
    emitCatalogUpdated();
  }
}

export async function runCatalogUpdate(): Promise<void> {
  if (!repository?.isReady) {
    notify(getString("catalog-storage-not-ready"), "fail");
    return;
  }
  if (repository.loadOutcome?.status === "read-only") {
    notify(getString("catalog-storage-not-ready"), "fail");
    return;
  }
  service ??= buildService(repository);
  if (service.isRunning) {
    notify(getString("catalog-busy"), "default");
    return;
  }
  const orgs = configuredOrganizations(CATALOG);
  const popup = new ztoolkit.ProgressWindow(addon.data.config.addonName, {
    closeOnClick: false,
    closeTime: -1,
  })
    .createLine({
      text: getString("catalog-start", { args: { count: orgs.length } }),
      type: "default",
      progress: 0,
    })
    .show();
  signal = { cancelled: false };
  try {
    const summary = await service.run(orgs, {
      signal,
      onProgress: ({ done, total, organizationId }) => {
        const org = orgs.find((o) => o.id === organizationId);
        popup.changeLine({
          progress: Math.round((done / total) * 100),
          text: getString("catalog-progress", {
            args: { done, total, name: org?.shortName ?? organizationId },
          }),
        });
      },
    });
    const failed = summary.results.filter((r) => !r.ok);
    const added = summary.results.reduce((n, r) => n + r.added, 0);
    const guidelines = repository
      .listDiscovered()
      .filter((d) => d.relevance === "guideline").length;
    const key =
      summary.status === "cancelled"
        ? "catalog-cancelled"
        : failed.length
          ? "catalog-done-with-errors"
          : "catalog-done";
    popup.changeLine({
      progress: 100,
      type:
        failed.length || summary.status === "cancelled" ? "default" : "success",
      text: getString(key, {
        args: {
          orgs: summary.results.length,
          added,
          guidelines,
          failed: failed.length,
          failedNames: failed.map((f) => f.organizationId).join(", "),
        },
      }),
    });
  } catch (e) {
    const busy = e instanceof DiscoveryBusyError;
    popup.changeLine({
      progress: 100,
      type: busy ? "default" : "fail",
      text: busy
        ? getString("catalog-busy")
        : getString("error-generic", { args: { message: String(e) } }),
    });
  } finally {
    signal = undefined;
    popup.startCloseTimer(10000);
    emitCatalogUpdated();
  }
}
