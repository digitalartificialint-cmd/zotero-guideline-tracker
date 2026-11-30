import { config } from "../../package.json";
import { getPref, setPref } from "../utils/prefs";
import { schedulerStatusText } from "../services/schedulerRuntime.ts";

export const ALLOWED_INTERVALS = [6, 12, 24, 168] as const;

/**
 * Checkboxes are bound declaratively (`preference="..."`). The interval is an
 * integer pref, so it is synced here to avoid storing a string value.
 */
export function registerPrefsScripts(win: Window): void {
  const status = win.document.getElementById(
    `zotero-prefpane-${config.addonRef}-schedulerStatus`,
  );
  const refreshStatus = () => {
    if (status) status.textContent = schedulerStatusText();
  };
  refreshStatus();
  for (const id of ["trackingEnabled", "autoCheckEnabled"])
    win.document
      .getElementById(`zotero-prefpane-${config.addonRef}-${id}`)
      ?.addEventListener("command", () => win.setTimeout(refreshStatus, 200));
  const list = win.document.getElementById(
    `zotero-prefpane-${config.addonRef}-checkIntervalHours`,
  ) as (XUL.MenuList & { value: string }) | null;
  if (!list) return;
  const current = Number(getPref("checkIntervalHours"));
  list.value = String(
    (ALLOWED_INTERVALS as readonly number[]).includes(current) ? current : 24,
  );
  list.addEventListener("command", () => {
    const n = Number(list.value);
    if ((ALLOWED_INTERVALS as readonly number[]).includes(n)) {
      setPref("checkIntervalHours", n);
      refreshStatus();
    }
  });
}
