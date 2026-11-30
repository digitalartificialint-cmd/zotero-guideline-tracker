/**
 * Entry point of the bundled plugin script. bootstrap.js loads it into a
 * scope that provides `rootURI`; it publishes the lifecycle under
 * `Zotero.<addonInstance>` so bootstrap.js and the preferences pane can
 * reach it.
 */
import { lifecycle } from "./lifecycle.ts";
import { PLUGIN, runtime } from "./platform/plugin.ts";

declare const rootURI: string;

runtime.rootURI = rootURI;

const zotero = Zotero as unknown as Record<string, unknown>;
if (!zotero[PLUGIN.global]) {
  zotero[PLUGIN.global] = {
    lifecycle,
    get ready() {
      return runtime.ready;
    },
  };
}
