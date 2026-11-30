/**
 * Release checks (Phase 10): the XPI carries the project license and the
 * licenses of the code it bundles.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), "utf8");

test("license: addon/LICENSE.txt is the project LICENSE", () => {
  assert.equal(read("addon", "LICENSE.txt"), read("LICENSE"));
  assert.match(read("LICENSE"), /GNU AFFERO GENERAL PUBLIC LICENSE/);
});

test("license: every bundled package has its notice in the XPI", () => {
  const notices = read("addon", "THIRD-PARTY-NOTICES.txt");
  const pkg = JSON.parse(read("package.json"));
  const imported = new Set<string>();
  const files = readdirSync(join(ROOT, "src"), { recursive: true })
    .map(String)
    .filter((f) => f.endsWith(".ts"));
  for (const f of files)
    for (const m of read("src", f).matchAll(/from "([^."][^"]*)"/g))
      imported.add(m[1].startsWith("@") ? m[1] : m[1].split("/")[0]);
  assert.deepEqual([...imported].sort(), Object.keys(pkg.dependencies).sort());
  for (const name of imported) {
    const dep = JSON.parse(read("node_modules", name, "package.json"));
    assert.ok(
      notices.includes(`${name} ${dep.version}`),
      `${name} ${dep.version} missing from THIRD-PARTY-NOTICES.txt`,
    );
    assert.ok(
      notices.includes(read("node_modules", name, "LICENSE").trim()),
      `${name}: license text missing`,
    );
  }
});

test("license: package.json and manifest agree on release metadata", () => {
  const pkg = JSON.parse(read("package.json"));
  const manifest = JSON.parse(read("addon", "manifest.json"));
  assert.equal(pkg.license, "AGPL-3.0-or-later");
  assert.equal(manifest.applications.zotero.strict_min_version, "8.0");
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  const config = read("zotero-plugin.config.ts");
  assert.ok(!config.includes("example.org"), "placeholder update URL");
});
