// Copy the built XPI next to the project as zotero-guideline-tracker-<version>.xpi.
// An existing file of the same version is never overwritten unless
// ZGT_OVERWRITE=1 is set (rebuilding the version currently in development).
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import process from "node:process";
import console from "node:console";

// CI (GitHub Actions) builds in a fresh checkout and publishes the XPI from
// .scaffold/build itself; the local copy is only for the developer.
if (process.env.CI) {
  console.log("CI: local XPI copy skipped");
  process.exit(0);
}

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const target = `../zotero-guideline-tracker-${version}.xpi`;
if (existsSync(target) && process.env.ZGT_OVERWRITE !== "1") {
  console.error(
    `XPI NOT copied: ${target} already exists. Bump the version in package.json, ` +
      `or set ZGT_OVERWRITE=1 to replace the in-development build of ${version}.`,
  );
  process.exit(1);
}
copyFileSync(".scaffold/build/guideline-tracker.xpi", target);
console.log(`XPI -> ${target}`);
