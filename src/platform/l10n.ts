/**
 * Fluent strings of the plugin (addon/locale/<lang>/addon.ftl). Message ids
 * in the files carry the plugin's prefix (`<ref>-…`) so they cannot clash
 * with Zotero's or other plugins' ids; code uses them without the prefix.
 */
import type { FluentMessageId } from "../../typings/i10n";
import { PLUGIN } from "./plugin.ts";

let strings: Localization | undefined;

/** Load addon.ftl for the current Zotero language (synchronous lookups). */
export function loadStrings(): void {
  // The plugin scope may lack the DOM Localization class; the main window
  // always has it.
  const L: typeof Localization =
    typeof Localization === "undefined"
      ? (
          Zotero.getMainWindow() as unknown as {
            Localization: typeof Localization;
          }
        ).Localization
      : Localization;
  strings = new L([`${PLUGIN.ref}-addon.ftl`], true);
}

/** Id as written in the .ftl files, e.g. for MenuManager `l10nID`. */
export function l10nId(id: FluentMessageId): string {
  return `${PLUGIN.ref}-${id}`;
}

/**
 * Text of a message, with Fluent arguments. Falls back to the prefixed id
 * (visible but harmless) if the strings are not loaded or the id is unknown.
 */
export function getString(
  id: FluentMessageId,
  options: { args?: Record<string, unknown> } = {},
): string {
  const full = l10nId(id);
  const [message] =
    strings?.formatMessagesSync([
      { id: full, args: options.args as Record<string, string | number> },
    ]) ?? [];
  return message?.value ?? full;
}
