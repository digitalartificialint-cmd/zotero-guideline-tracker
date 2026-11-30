import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG } from "../../src/catalog/catalogData.ts";
import {
  configuredOrganizations,
  organizationsFor,
  validateCatalog,
} from "../../src/catalog/catalog.ts";

test("bundled catalog is valid", () => {
  assert.deepEqual(validateCatalog(CATALOG), []);
});

test("catalog covers every requested specialty in both groups", () => {
  const top = [
    "dahiliye",
    "kardiyoloji",
    "gogus",
    "enfeksiyon",
    "yogun-bakim",
    "noroloji",
  ];
  for (const s of top) {
    for (const group of ["int", "tr"] as const) {
      assert.ok(
        organizationsFor(CATALOG, s, { group, includeChildren: true }).length >
          0,
        `${s}/${group}`,
      );
    }
  }
  const subs = CATALOG.specialties
    .filter((s) => s.parentId === "dahiliye")
    .map((s) => s.id);
  assert.ok(
    ["hematoloji", "endokrinoloji", "gastroenteroloji", "nefroloji"].every(
      (s) => subs.includes(s),
    ),
  );
});

test("Turkish nephrology and neurology societies have distinct ids", () => {
  const ids = CATALOG.organizations.map((o) => o.id);
  assert.ok(ids.includes("tr.nefroloji") && ids.includes("tr.noroloji"));
});

test("configured organizations have a discovery source", () => {
  const conf = configuredOrganizations(CATALOG);
  assert.ok(conf.length >= 20);
  assert.ok(conf.every((o) => o.pubmed || o.site));
});

test("validateCatalog reports problems", () => {
  const bad = {
    version: 1,
    specialties: [
      { id: "a", name: { en: "A", tr: "A" } },
      { id: "a", parentId: "zz", name: { en: "A", tr: "A" } },
    ],
    organizations: [
      {
        id: "x.o",
        group: "int" as const,
        shortName: "O",
        name: "O",
        specialties: ["nope"],
        status: "configured" as const,
        method: "pubmed" as const,
        pubmed: { term: "", titlePattern: "(" },
        officialUrl: "http://x",
      },
    ],
  };
  const errs = validateCatalog(bad).join("\n");
  for (const m of [
    "duplicate specialty",
    "unknown parent",
    "must start with group",
    "unknown specialty",
    "invalid titlePattern",
    "empty term",
    "https",
  ])
    assert.match(errs, new RegExp(m));
});
