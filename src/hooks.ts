import { getString, initLocale } from "./utils/locale";
import { registerPrefsScripts } from "./modules/preferenceScript";
import { createZToolkit } from "./utils/ztoolkit";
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
let pendingStorageNotice: string | undefined;

function describeOutcome(outcome: LoadOutcome): string | undefined {
  switch (outcome.status) {
    case "recovered-from-backup":
      return getString("storage-recovered", {
        args: { copy: outcome.corruptCopy },
      });
    case "reset":
      return getString("storage-reset", {
        args: { copy: outcome.corruptCopy },
      });
    case "read-only":
      return getString("storage-readonly", {
        args: { message: outcome.error },
      });
    default:
      return undefined;
  }
}

async function initStorage(): Promise<void> {
  const storage = new JsonStorage(
    ioUtilsFileSystem,
    storagePaths(pluginDataDir(), (...p) => PathUtils.join(...p)),
  );
  const repo = new TrackingRepository(storage);
  try {
    const outcome = await repo.init();
    repository = repo;
    setRepository(repo);
    setCatalogRepository(repo);
    pendingStorageNotice = describeOutcome(outcome);
    if (pendingStorageNotice) ztoolkit.log("storage", outcome);
  } catch (e) {
    ztoolkit.log("storage init failed", e);
    pendingStorageNotice = getString("storage-failed", {
      args: { message: String(e) },
    });
  }
}

function registerPrefs() {
  Zotero.PreferencePanes.register({
    pluginID: addon.data.config.addonID,
    src: rootURI + "content/preferences.xhtml",
    label: getString("prefs-title"),
    image: `chrome://${addon.data.config.addonRef}/content/icons/favicon.png`,
  });
}

async function onStartup() {
  await Promise.all([
    Zotero.initializationPromise,
    Zotero.unlockPromise,
    Zotero.uiReadyPromise,
  ]);

  initLocale();
  await initStorage();
  registerPrefs();
  registerItemMenu();
  registerToolsMenu();

  await Promise.all(
    Zotero.getMainWindows().map((win) => onMainWindowLoad(win)),
  );

  addon.data.initialized = true;
  // Automatic checks (if switched on); the first look is a little later so
  // Zotero's own startup is not slowed down.
  startScheduler();
}

async function onMainWindowLoad(win: _ZoteroTypes.MainWindow): Promise<void> {
  addon.data.ztoolkit = createZToolkit();
  win.MozXULElement.insertFTLIfNeeded(
    `${addon.data.config.addonRef}-mainWindow.ftl`,
  );
  if (pendingStorageNotice) {
    notify(pendingStorageNotice, "fail");
    pendingStorageNotice = undefined;
  }
}

async function onMainWindowUnload(_win: Window): Promise<void> {
  ztoolkit.unregisterAll();
}

async function onShutdown(): Promise<void> {
  stopScheduler();
  cancelCatalogUpdate();
  resetUpdateService();
  cancelPdfDownload();
  closeCatalogWindow();
  closeDashboard();
  closeComparison();
  unregisterMenus();
  ztoolkit.unregisterAll();
  try {
    await repository?.flush();
  } catch (e) {
    ztoolkit.log("flush on shutdown failed", e);
  }
  setRepository(undefined);
  setCatalogRepository(undefined);
  repository = undefined;
  addon.data.alive = false;
  // @ts-expect-error - Plugin instance is not typed
  delete Zotero[addon.data.config.addonInstance];
}

async function onPrefsEvent(type: string, data: { [key: string]: any }) {
  switch (type) {
    case "load":
      registerPrefsScripts(data.window);
      break;
    default:
      return;
  }
}

export default {
  onStartup,
  onShutdown,
  onMainWindowLoad,
  onMainWindowUnload,
  onPrefsEvent,
};
