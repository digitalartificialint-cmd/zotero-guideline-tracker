import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG } from "../../src/catalog/catalogData.ts";
import {
  ALL_SPECIALTIES,
  DEFAULT_FILTER,
  buildView,
  matchesQuery,
  orderedSpecialties,
  organizationsInScope,
  specialtyCounts,
} from "../../src/ui/catalogModel.ts";
import type { DiscoveredDocument } from "../../src/core/models.ts";

function doc(
  id: string,
  orgs: string[],
  over: Partial<DiscoveredDocument> = {},
): DiscoveredDocument {
  return {
    id: `pmid:${id}`,
    pmid: id,
    organizationIds: orgs,
    title: `Title ${id}`,
    pubTypes: [],
    relevance: "guideline",
    kind: "full-guideline",
    publicationStatus: "final",
    classificationReasons: [],
    evidence: [],
    firstSeenAt: "x",
    lastSeenAt: "x",
    publicationDate: "2024-01-01",
    ...over,
  };
}

const docs = [
  doc("1", ["int.kdigo"], {
    title: "KDIGO 2024 CKD guideline",
    publicationDate: "2024-04-01",
  }),
  doc("2", ["int.esc"], {
    title: "2024 ESC Guidelines for atrial fibrillation",
    publicationDate: "2024-08-30",
  }),
  doc("3", ["int.esc"], {
    title: "Correction to: 2024 ESC Guidelines",
    kind: "corrigendum",
  }),
  doc("4", ["int.esc"], {
    title: "The 10 commandments",
    relevance: "related",
    kind: "unknown",
  }),
  doc("5", ["int.ash"], {
    title: "ASH 2026 iron deficiency",
    publicationDate: "2026-11-10",
  }),
  doc("6", ["int.ssc"], { title: "Surviving Sepsis Campaign 2026" }),
];

test("parent specialty includes sub-specialties", () => {
  const ids = organizationsInScope(CATALOG, "dahiliye", "int").map((o) => o.id);
  assert.ok(
    ids.includes("int.acp") &&
      ids.includes("int.kdigo") &&
      ids.includes("int.ash"),
  );
  assert.ok(!ids.includes("int.esc"));
  const tr = organizationsInScope(CATALOG, "nefroloji", "tr").map((o) => o.id);
  assert.deepEqual(tr.sort(), ["tr.hipertansiyon-bobrek", "tr.nefroloji"]);
});

test("default view hides related papers and corrections, newest first", () => {
  const v = buildView(CATALOG, docs, DEFAULT_FILTER);
  assert.deepEqual(
    v.documents.map((d) => d.pmid),
    ["5", "2", "1", "6"],
  );
});

test("toggles show related papers and corrections", () => {
  const v = buildView(CATALOG, docs, {
    ...DEFAULT_FILTER,
    showRelated: true,
    showCorrections: true,
  });
  assert.equal(v.documents.length, 6);
});

test("specialty and organization filters", () => {
  const kar = buildView(CATALOG, docs, {
    ...DEFAULT_FILTER,
    specialtyId: "kardiyoloji",
  });
  assert.deepEqual(
    kar.documents.map((d) => d.pmid),
    ["2"],
  );
  assert.equal(kar.organizations.find((o) => o.org.id === "int.esc")!.count, 1);
  const ybu = buildView(CATALOG, docs, {
    ...DEFAULT_FILTER,
    specialtyId: "yogun-bakim",
  });
  assert.deepEqual(
    ybu.documents.map((d) => d.pmid),
    ["6"],
    "SSC is in both infection and ICU",
  );
  const one = buildView(CATALOG, docs, {
    ...DEFAULT_FILTER,
    specialtyId: "dahiliye",
    organizationId: "int.ash",
  });
  assert.deepEqual(
    one.documents.map((d) => d.pmid),
    ["5"],
  );
  const stale = buildView(CATALOG, docs, {
    ...DEFAULT_FILTER,
    specialtyId: "kardiyoloji",
    organizationId: "int.ash",
  });
  assert.deepEqual(
    stale.documents.map((d) => d.pmid),
    ["2"],
    "org outside scope is ignored",
  );
});

test("Turkey group lists its organizations; INT documents stay out", () => {
  const v = buildView(CATALOG, docs, { ...DEFAULT_FILTER, group: "tr" });
  assert.equal(v.documents.length, 0);
  assert.ok(v.organizations.length > 10);
  assert.ok(v.organizations.some((o) => o.org.status === "configured"));
  assert.ok(v.organizations.some((o) => o.org.status === "planned"));
});

test("kind filter and search (Turkish-insensitive, all words)", () => {
  assert.deepEqual(
    buildView(CATALOG, docs, {
      ...DEFAULT_FILTER,
      kind: "corrigendum",
      showCorrections: true,
    }).documents.map((d) => d.pmid),
    ["3"],
  );
  const names = new Map([["int.esc", "ESC"]]);
  assert.ok(matchesQuery(docs[1], "esc ATRIAL", names));
  assert.ok(!matchesQuery(docs[1], "esc kidney", names));
  assert.ok(
    matchesQuery(
      doc("9", [], { title: "Kılavuz İÇİN örnek" }),
      "kilavuz icin",
      names,
    ),
  );
});

test("specialty counts exclude corrections and related papers", () => {
  const c = specialtyCounts(CATALOG, docs, "int");
  assert.equal(c.get(ALL_SPECIALTIES), 4);
  assert.equal(c.get("kardiyoloji"), 1);
  assert.equal(c.get("dahiliye"), 2);
  assert.equal(c.get("enfeksiyon"), 1);
});

test("specialties are listed parent-first", () => {
  const o = orderedSpecialties(CATALOG);
  assert.equal(o[0].id, "dahiliye");
  assert.equal(o[1].depth, 1);
  assert.equal(o.length, CATALOG.specialties.length);
});
