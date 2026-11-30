/**
 * Build settings for zotero-plugin-scaffold (`npm run build`, `npm start`,
 * `npm test`, `npm run release`). Names and IDs come from package.json.
 */
import { defineConfig } from "zotero-plugin-scaffold";
import pkg from "./package.json";

const { addonName, addonID, addonRef, addonInstance, prefsPrefix } = pkg.config;
const repo =
  "https://github.com/digitalartificialint-cmd/zotero-guideline-tracker";

export default defineConfig({
  name: addonName,
  id: addonID,
  namespace: addonRef,
  source: ["src", "addon"],
  dist: ".scaffold/build",
  // Zotero reads update.json from the fixed "release" tag of GitHub
  // releases; every version's XPI is attached to its own v<version> tag.
  updateURL: `${repo}/releases/download/release/update.json`,
  xpiDownloadLink: `${repo}/releases/download/v{{version}}/{{xpiName}}.xpi`,
  build: {
    assets: ["addon/**/*.*"],
    // Placeholders such as __addonRef__ in addon/ files are replaced by these.
    define: {
      ...pkg.config,
      author: pkg.author,
      description: pkg.description,
      homepage: pkg.homepage,
      buildVersion: pkg.version,
      buildTime: "{{buildTime}}",
    },
    prefs: { prefix: prefsPrefix },
    esbuildOptions: [
      {
        entryPoints: ["src/main.ts"],
        bundle: true,
        target: "firefox115",
        outfile: `.scaffold/build/addon/content/scripts/${addonRef}.js`,
      },
    ],
  },
  test: {
    // The plugin is ready once its lifecycle finished startup.
    waitForPlugin: `() => Zotero.${addonInstance}?.ready === true`,
  },
});
