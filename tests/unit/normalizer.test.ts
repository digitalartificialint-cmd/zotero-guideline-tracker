import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeDOI,
  normalizePMID,
  readExtraField,
} from "../../src/core/normalizer.ts";

test("normalizeDOI strips prefixes, whitespace and case", () => {
  const want = "10.1093/eurheartj/ehae176";
  for (const input of [
    "10.1093/eurheartj/ehae176",
    "10.1093/EURHEARTJ/EHAE176",
    "  10.1093/eurheartj/ehae176 \n",
    "doi:10.1093/eurheartj/ehae176",
    "DOI: 10.1093/eurheartj/ehae176",
    "https://doi.org/10.1093/eurheartj/ehae176",
    "http://dx.doi.org/10.1093/eurheartj/ehae176",
    "https://doi.org/10.1093%2Feurheartj%2Fehae176",
    "10.1093/eurheartj/ehae176.",
  ]) {
    assert.equal(normalizeDOI(input), want, input);
  }
});

test("normalizeDOI rejects non-DOIs", () => {
  for (const input of [
    "",
    "   ",
    "not a doi",
    "11.1000/x",
    "10.12/x",
    undefined,
    null,
    42,
  ]) {
    assert.equal(normalizeDOI(input), undefined, String(input));
  }
});

test("normalizePMID keeps digits only", () => {
  assert.equal(normalizePMID("38597108"), "38597108");
  assert.equal(normalizePMID(" PMID: 0038597108 "), "38597108");
  assert.equal(normalizePMID(38597108), "38597108");
  assert.equal(normalizePMID("abc"), undefined);
  assert.equal(normalizePMID("0"), undefined);
});

test("readExtraField finds keyed lines case-insensitively", () => {
  const extra = "Some note\nPMID: 123456\ndoi: 10.1000/abc";
  assert.equal(readExtraField(extra, "PMID"), "123456");
  assert.equal(readExtraField(extra, "DOI"), "10.1000/abc");
  assert.equal(readExtraField(extra, "PMCID"), undefined);
  assert.equal(readExtraField(undefined, "PMID"), undefined);
});
