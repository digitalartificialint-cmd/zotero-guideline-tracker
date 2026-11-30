/**
 * Localization checks (Phase 10): en-US and tr-TR have the same messages,
 * attributes and variables; ids used outside TypeScript's FluentMessageId
 * check (preferences.xhtml, menu l10n ids, keys built at run time) exist.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..", "..");
const LOCALES = ["en-US", "tr-TR"];
const FILES = ["addon.ftl", "mainWindow.ftl", "preferences.ftl"];

interface Message {
  attrs: Set<string>;
  vars: Set<string>;
  text: string;
}

function parseFtl(path: string): Map<string, Message> {
  const out = new Map<string, Message>();
  let cur: Message | undefined;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (line.startsWith("#")) continue;
    const id = /^([a-zA-Z][\w-]*)\s*=/.exec(line);
    if (id) {
      assert.ok(!out.has(id[1]), `${path}: duplicate id ${id[1]}`);
      cur = { attrs: new Set(), vars: new Set(), text: "" };
      out.set(id[1], cur);
    }
    if (!cur) continue;
    const attr = /^\s+\.([\w-]+)\s*=/.exec(line);
    if (attr) cur.attrs.add(attr[1]);
    for (const m of line.matchAll(/\$([\w-]+)/g)) cur.vars.add(m[1]);
    cur.text += line + "\n";
  }
  return out;
}

const ftl = (locale: string, file: string) =>
  parseFtl(join(ROOT, "addon", "locale", locale, file));

test("locales: only en-US and tr-TR are shipped", () => {
  assert.deepEqual(
    readdirSync(join(ROOT, "addon", "locale")).sort(),
    [...LOCALES].sort(),
  );
});

for (const file of FILES) {
  test(`locales: ${file} has the same messages in en-US and tr-TR`, () => {
    const en = ftl("en-US", file);
    const tr = ftl("tr-TR", file);
    assert.deepEqual([...tr.keys()].sort(), [...en.keys()].sort());
    for (const [id, m] of en) {
      const t = tr.get(id)!;
      assert.deepEqual([...t.attrs].sort(), [...m.attrs].sort(), `${id} attrs`);
      assert.deepEqual([...t.vars].sort(), [...m.vars].sort(), `${id} vars`);
    }
  });

  test(`locales: ${file} selectors have a default variant and no empty message`, () => {
    for (const locale of LOCALES)
      for (const [id, m] of ftl(locale, file)) {
        if (m.text.includes("->"))
          assert.ok(m.text.includes("*["), `${locale} ${id}: no *[default]`);
        const body = m.text.slice(m.text.indexOf("=") + 1).trim();
        assert.ok(body.length > 0, `${locale} ${id}: empty`);
      }
  });
}

test("locales: preferences.xhtml data-l10n-id values exist", () => {
  const xhtml = readFileSync(
    join(ROOT, "addon", "content", "preferences.xhtml"),
    "utf8",
  );
  const ids = [...xhtml.matchAll(/data-l10n-id="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length > 5);
  for (const locale of LOCALES) {
    const msgs = ftl(locale, "preferences.ftl");
    for (const id of ids) assert.ok(msgs.has(id), `${locale}: ${id}`);
  }
});

test("locales: menu l10n ids exist in mainWindow.ftl", () => {
  const src = readFileSync(
    join(ROOT, "src", "zotero", "menuManager.ts"),
    "utf8",
  );
  const ids = [...src.matchAll(/getLocaleID\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(ids.length > 10);
  for (const locale of LOCALES) {
    const msgs = ftl(locale, "mainWindow.ftl");
    for (const id of ids) assert.ok(msgs.has(id), `${locale}: ${id}`);
  }
});

/** Keys that the UI builds at run time from these values. */
const DYNAMIC: Record<string, string[]> = {
  "cat-kind": [
    "full-guideline",
    "focused-update",
    "corrigendum",
    "supplement",
    "consensus",
    "executive-summary",
    "draft",
    "retraction",
    "unknown",
  ],
  "upd-status": [
    "current",
    "update-available",
    "partial-update",
    "superseded",
    "withdrawn",
    "unknown",
    "review-required",
    "not-checked",
  ],
  "dash-problem": ["failed", "incomplete", "never-checked", "link-only"],
  "dash-source": ["pubmed", "site", "link-only"],
  "upd-decided": ["accepted", "rejected"],
  "upd-phase": ["catalog", "crossref", "match"],
  "cat-group": ["int", "tr"],
  "cat-collection": ["tree", "root", "none"],
  "cmp-filter": [
    "notable",
    "recommendations",
    "changed",
    "only-b",
    "only-a",
    "all",
  ],
  "cmp-error": ["no-pdf", "extract-failed", "busy", "same-item"],
  "dash-col": [
    "status",
    "guideline",
    "organization",
    "candidate",
    "last-check",
    "last-ok",
    "source",
  ],
  "upd-strength": ["strong", "review", "weak"],
  "dash-ev": [
    "organization",
    "topic",
    "documentType",
    "title",
    "officialRelationship",
  ],
  "dash-role": [
    "this",
    "tracked",
    "candidate-pending",
    "candidate-accepted",
    "candidate-rejected",
    "known",
  ],
};

test("locales: keys built at run time exist in both locales", () => {
  for (const locale of LOCALES) {
    const msgs = ftl(locale, "addon.ftl");
    for (const [prefix, values] of Object.entries(DYNAMIC))
      for (const v of values)
        assert.ok(msgs.has(`${prefix}-${v}`), `${locale}: ${prefix}-${v}`);
  }
});

test("locales: every run-time key prefix used in src is covered", () => {
  const files = readdirSync(join(ROOT, "src"), { recursive: true })
    .map(String)
    .filter((f) => f.endsWith(".ts"));
  const prefixes = new Set<string>();
  for (const f of files) {
    const src = readFileSync(join(ROOT, "src", f), "utf8");
    for (const m of src.matchAll(/getString\(\s*`([a-z-]+)-\$\{/g))
      prefixes.add(m[1]);
  }
  assert.ok(prefixes.size >= 10);
  for (const p of prefixes)
    assert.ok(p in DYNAMIC, `run-time key prefix ${p} is not listed above`);
});
