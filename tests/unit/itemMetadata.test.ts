import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildTrackedItem,
  checkEligibility,
} from "../../src/core/itemMetadata.ts";
import type { ItemLike } from "../../src/core/itemMetadata.ts";

function fakeItem(
  fields: Record<string, string>,
  over: Partial<ItemLike> = {},
): ItemLike {
  return {
    libraryID: 1,
    key: "ABCD1234",
    deleted: false,
    isRegularItem: () => true,
    getField: (f) => fields[f] ?? "",
    ...over,
  };
}

test("invalid items are rejected", () => {
  assert.deepEqual(checkEligibility(undefined), {
    ok: false,
    reason: "no-item",
  });
  assert.deepEqual(
    checkEligibility(fakeItem({}, { isRegularItem: () => false })),
    { ok: false, reason: "not-regular" },
  );
  assert.deepEqual(checkEligibility(fakeItem({}, { deleted: true })), {
    ok: false,
    reason: "deleted",
  });
  assert.deepEqual(checkEligibility(fakeItem({}, { key: "bad" })), {
    ok: false,
    reason: "invalid-id",
  });
  assert.deepEqual(checkEligibility(fakeItem({}, { libraryID: 0 })), {
    ok: false,
    reason: "invalid-id",
  });
  assert.throws(() =>
    buildTrackedItem(fakeItem({}, { isRegularItem: () => false }), new Date()),
  );
});

test("buildTrackedItem reads and normalizes metadata", () => {
  const now = new Date("2026-11-30T10:00:00.000Z");
  const rec = buildTrackedItem(
    fakeItem({
      title: " 2024 ESC Guidelines for the management of atrial fibrillation ",
      DOI: "https://doi.org/10.1093/EURHEARTJ/EHAE176",
      date: "2024-08-30",
      url: "https://academic.oup.com/eurheartj/article/45/36/3314/7738779",
      extra: "PMID: 39210723",
    }),
    now,
  );
  assert.deepEqual(rec, {
    libraryId: 1,
    itemKey: "ABCD1234",
    title: "2024 ESC Guidelines for the management of atrial fibrillation",
    doi: "10.1093/eurheartj/ehae176",
    pmid: "39210723",
    date: "2024-08-30",
    url: "https://academic.oup.com/eurheartj/article/45/36/3314/7738779",
    trackedAt: "2026-11-30T10:00:00.000Z",
  });
});

test("DOI falls back to Extra; getField errors are tolerated", () => {
  const rec = buildTrackedItem(
    fakeItem(
      {},
      {
        getField: (f) => {
          if (f === "DOI") throw new Error("invalid field for type");
          if (f === "extra") return "DOI: 10.5555/report.1";
          return "";
        },
      },
    ),
    new Date(),
  );
  assert.equal(rec.doi, "10.5555/report.1");
  assert.equal(rec.title, "");
  assert.equal("pmid" in rec, false);
});
