/* Guideline Tracker — Zotero bootstrap entry points.
 *
 * Zotero calls the functions below (see "Zotero 7 for developers",
 * https://www.zotero.org/support/dev/zotero_7_for_developers). They only
 * register the chrome package and hand over to the bundled plugin script;
 * all logic lives in src/ (compiled to content/scripts/__addonRef__.js).
 */

let chromeRegistration = null;

function plugin() {
  return Zotero.__addonInstance__;
}

async function startup({ rootURI }) {
  const addonStartup = Components.classes[
    "@mozilla.org/addons/addon-manager-startup;1"
  ].getService(Components.interfaces.amIAddonManagerStartup);
  chromeRegistration = addonStartup.registerChrome(
    Services.io.newURI(`${rootURI}manifest.json`),
    [["content", "__addonRef__", `${rootURI}content/`]],
  );
  // The plugin script sees `rootURI` as a global of its own scope.
  Services.scriptloader.loadSubScript(
    `${rootURI}content/scripts/__addonRef__.js`,
    { rootURI },
  );
  await plugin().lifecycle.startup();
}

async function onMainWindowLoad({ window }) {
  await plugin()?.lifecycle.mainWindowLoaded(window);
}

async function onMainWindowUnload({ window }) {
  plugin()?.lifecycle.mainWindowUnloaded(window);
}

async function shutdown(_data, reason) {
  // When Zotero itself quits, nothing needs to be undone.
  if (reason === APP_SHUTDOWN) return;
  await plugin()?.lifecycle.shutdown();
  chromeRegistration?.destruct();
  chromeRegistration = null;
}

// Uninstalling leaves the user's library and data untouched on purpose.
function install() {}
function uninstall() {}
