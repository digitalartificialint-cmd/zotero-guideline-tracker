/**
 * Identity and run-time state of Guideline Tracker inside Zotero, plus the
 * small Zotero services every part of the plugin uses (log, popups, file
 * dialogs). The values come from package.json so the build, the manifest
 * and the code always agree.
 */
import { FilePickerHelper, ProgressWindowHelper } from "zotero-plugin-toolkit";
import { config } from "../../package.json";

export const PLUGIN = {
  /** Add-on ID in the manifest (never changes after publishing). */
  id: config.addonID,
  /** Chrome package name and prefix of Fluent message ids. */
  ref: config.addonRef,
  /** Name shown in popups. */
  name: config.addonName,
  /** Property of the global Zotero object that holds the plugin. */
  global: config.addonInstance,
  /** Prefix of the plugin's preferences. */
  prefsPrefix: config.prefsPrefix,
} as const;

/** Mutable state of the running plugin. */
export const runtime = {
  /** Root of the installed add-on (set by bootstrap.js). */
  rootURI: "",
  /** True between a completed startup and shutdown. */
  ready: false,
};

/** chrome:// URL of a file in addon/content. */
export function contentURL(path: string): string {
  return `chrome://${PLUGIN.ref}/content/${path}`;
}

/** Write to Zotero's debug output (Help → Debug Output Logging). */
export function log(...parts: unknown[]): void {
  const text = parts
    .map((p) =>
      p instanceof Error
        ? `${p.name}: ${p.message}`
        : typeof p === "string"
          ? p
          : safeJson(p),
    )
    .join(" ");
  Zotero.debug(`[${PLUGIN.name}] ${text}`);
}

function safeJson(v: unknown): string {
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

let iconSet = false;

/** Zotero popup in the corner of the main window (zotero-plugin-toolkit). */
export function openPopup(
  options: { closeOnClick?: boolean; closeTime?: number } = {},
): ProgressWindowHelper {
  if (!iconSet) {
    ProgressWindowHelper.setIconURI("default", contentURL("icons/icon48.png"));
    iconSet = true;
  }
  return new ProgressWindowHelper(PLUGIN.name, options);
}

/** Native "save file" dialog; resolves to the chosen path or false. */
export function chooseSavePath(
  title: string,
  filters: [string, string][],
  suggestedName: string,
  win?: Window,
): Promise<string | false> {
  return new FilePickerHelper(
    title,
    "save",
    filters,
    suggestedName,
    win,
  ).open();
}
