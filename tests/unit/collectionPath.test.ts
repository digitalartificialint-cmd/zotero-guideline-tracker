import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG } from "../../src/catalog/catalogData.ts";
import {
  collectionPath,
  isCollectionMode,
  specialtyFor,
} from "../../src/catalog/collectionPath.ts";
import { getOrganization } from "../../src/catalog/catalog.ts";

const base = { rootName: "", lang: "tr" as const };

test("tree mode: root / specialty / organization", () => {
  assert.deepEqual(
    collectionPath(CATALOG, ["int.esc"], { ...base, mode: "tree" }),
    ["Kılavuzlar", "Kardiyoloji", "ESC"],
  );
  assert.deepEqual(
    collectionPath(CATALOG, ["int.kdigo"], {
      ...base,
      mode: "tree",
      lang: "en",
    }),
    ["Clinical Guidelines", "Nephrology", "KDIGO"],
  );
});

test("custom root name, root-only and none modes", () => {
  assert.deepEqual(
    collectionPath(CATALOG, ["int.esc"], {
      ...base,
      rootName: " Rehberler ",
      mode: "tree",
    }),
    ["Rehberler", "Kardiyoloji", "ESC"],
  );
  assert.deepEqual(
    collectionPath(CATALOG, ["int.esc"], { ...base, mode: "root" }),
    ["Kılavuzlar"],
  );
  assert.equal(
    collectionPath(CATALOG, ["int.esc"], { ...base, mode: "none" }),
    undefined,
  );
});

test("multi-specialty organizations follow the selected specialty", () => {
  const ssc = getOrganization(CATALOG, "int.ssc")!;
  assert.equal(specialtyFor(CATALOG, ssc), "enfeksiyon");
  assert.equal(specialtyFor(CATALOG, ssc, "yogun-bakim"), "yogun-bakim");
  assert.deepEqual(
    collectionPath(CATALOG, ["int.ssc"], {
      ...base,
      mode: "tree",
      selectedSpecialtyId: "yogun-bakim",
    }),
    ["Kılavuzlar", "Yoğun Bakım", "SSC"],
  );
});

test("selecting a parent specialty files into the sub-specialty", () => {
  assert.deepEqual(
    collectionPath(CATALOG, ["int.ash"], {
      ...base,
      mode: "tree",
      selectedSpecialtyId: "dahiliye",
    }),
    ["Kılavuzlar", "Hematoloji", "ASH"],
  );
});

test("joint documents use the selected organization when present", () => {
  assert.deepEqual(
    collectionPath(CATALOG, ["int.ers", "int.escmid"], {
      ...base,
      mode: "tree",
      preferredOrganizationId: "int.escmid",
    }),
    ["Kılavuzlar", "Enfeksiyon Hastalıkları", "ESCMID"],
  );
  assert.deepEqual(
    collectionPath(CATALOG, ["int.ers", "int.escmid"], {
      ...base,
      mode: "tree",
    })!.at(-1),
    "ERS",
  );
});

test("unknown organization falls back to the root", () => {
  assert.deepEqual(
    collectionPath(CATALOG, ["x.unknown"], { ...base, mode: "tree" }),
    ["Kılavuzlar"],
  );
  assert.ok(isCollectionMode("tree") && !isCollectionMode("x"));
});
