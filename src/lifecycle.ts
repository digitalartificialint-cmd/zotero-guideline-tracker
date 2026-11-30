/**
 * What the plugin does when Zotero starts it, opens or closes a main
 * window, shows its preferences pane, and stops it. Called from
 * bootstrap.js (and preferences.xhtml) through `Zotero.<addonInstance>`.
 */
import { getString, loadStrings } from "./platform/l10n.ts";
import { PLUGIN, contentURL, log, runtime } from "./platform/plugin.ts";
import { registerPrefsScripts } from "./modules/preferenceScript.ts";
import { JsonStorage, storagePaths } from "./storage/jsonStorage.ts";
import type { LoadOutcome } from "./storage/jsonStorage.ts";
import { TrackingRepository } from "./storage/repository.ts";
import { ioUtilsFileSystem, pluginDataDir } from "./zotero/ioAdapter.ts";
import {
  registerItemMenu,
  registerToolsMenu,
  unregisterMenus,
} from "./zotero/menuManager.ts";
import { closeCatalogWindow } from "./ui/catalogWindow.ts";
import { closeDashboard } from "./ui/dashboard.ts";
import { closeComparison } from "./ui/comparison.ts";
import { resetUpdateService } from "./services/updateActions.ts";
import { cancelPdfDownload } from "./services/pdfService.ts";
import {
  cancelCatalogUpdate,
  setCatalogRepository,
} from "./services/catalogService.ts";
import { setRepository } from "./services/trackingService.ts";
import { notify } from "./services/notificationService.ts";
import { startScheduler, stopScheduler } from "./services/schedulerRuntime.ts";

let repository: TrackingRepository | undefined;
/** Storage problem found at startup, shown once a main window exists. */
let storageNotice: string | undefined;

function noticeFor(outcome: LoadOutcome): string | undefined {
  if (outcome.status === "recovered-from-backup")
    return getString("storage-recovered", {
      args: { copy: outcome.corruptCopy },
    });
  if (outcome.status === "reset")
    return getString("storage-reset", { args: { copy: outcome.corruptCopy } });
  if (outcome.status === "read-only")
    return getString("storage-readonly", { args: { message: outcome.error } });
  return undefined;
}

async function openStorage(): Promise<void> {
  const repo = new TrackingRepository(
    new JsonStorage(
      ioUtilsFileSystem,
      storagePaths(pluginDataDir(), (...p) => PathUtils.join(...p)),
    ),
  );
  try {
    const outcome = await repo.init();
    repository = repo;
    setRepository(repo);
    setCatalogRepository(repo);
    storageNotice = noticeFor(outcome);
    if (storageNotice) log("storage", outcome);
  } catch (e) {
    log("storage could not be opened", e);
    storageNotice = getString("storage-failed", {
      args: { message: String(e) },
    });
  }
}

async function startup(): Promise<void> {
  await Promise.all([
    Zotero.initializationPromise,
    Zotero.unlockPromise,
    Zotero.uiReadyPromise,
  ]);
  loadStrings();
  await openStorage();
  Zotero.PreferencePanes.register({
    pluginID: PLUGIN.id,
    src: `${runtime.rootURI}content/preferences.xhtml`,
    label: getString("prefs-title"),
    image: contentURL("icons/icon48.png"),
  });
  registerItemMenu();
  registerToolsMenu();
  for (const win of Zotero.getMainWindows()) await mainWindowLoaded(win);
  runtime.ready = true;
  // Automatic checks, if switched on; the first one waits a little so
  // Zotero's own startup is not slowed down.
  startScheduler();
}

async function mainWindowLoaded(win: _ZoteroTypes.MainWindow): Promise<void> {
  win.MozXULElement.insertFTLIfNeeded(`${PLUGIN.ref}-mainWindow.ftl`);
  if (storageNotice) {
    notify(storageNotice, "fail");
    storageNotice = undefined;
  }
}

function mainWindowUnloaded(_win: Window): void {
  // Menus are registered per application, not per window: nothing to do.
}

async function shutdown(): Promise<void> {
  runtime.ready = false;
  // Stop background work first, then close windows and menus, then make
  // sure the last write reached the disk.
  stopScheduler();
  cancelCatalogUpdate();
  resetUpdateService();
  cancelPdfDownload();
  closeCatalogWindow();
  closeDashboard();
  closeComparison();
  unregisterMenus();
  try {
    await repository?.flush();
  } catch (e) {
    log("final write failed", e);
  }
  setRepository(undefined);
  setCatalogRepository(undefined);
  repository = undefined;
  delete (Zotero as unknown as Record<string, unknown>)[PLUGIN.global];
}

function preferencesLoaded(win: Window): void {
  registerPrefsScripts(win);
}

export const lifecycle = {
  startup,
  mainWindowLoaded,
  mainWindowUnloaded,
  shutdown,
  preferencesLoaded,
};
