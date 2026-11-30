/**
 * Typed access to the plugin's preferences (defaults in addon/prefs.js,
 * types generated into typings/prefs.d.ts).
 */
import { PLUGIN } from "./plugin.ts";

type Prefs = _ZoteroTypes.Prefs["PluginPrefsMap"];

const fullName = (key: string) => `${PLUGIN.prefsPrefix}.${key}`;

export function getPref<K extends keyof Prefs>(key: K): Prefs[K] {
  return Zotero.Prefs.get(fullName(key), true) as Prefs[K];
}

export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]): void {
  Zotero.Prefs.set(fullName(key), value, true);
}
