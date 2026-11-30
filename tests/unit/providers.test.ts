import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PubMedClient,
  parseESearch,
  parseESummary,
  parsePubMedDate,
} from "../../src/providers/pubmed.ts";
import {
  CrossrefClient,
  parseCrossrefWork,
} from "../../src/providers/crossref.ts";
import {
  HttpClient,
  HttpError,
  defaultHttpOptions,
} from "../../src/net/http.ts";
import type { HttpRequest } from "../../src/net/http.ts";
import { toDiscoveredDocument } from "../../src/services/discoveryService.ts";
import { CATALOG } from "../../src/catalog/catalogData.ts";
import { getOrganization } from "../../src/catalog/catalog.ts";

const fx = (p: string) =>
  readFileSync(new URL(`../fixtures/${p}`, import.meta.url), "utf8");

test("ESearch fixture parses count and ids", () => {
  const r = parseESearch(fx("pubmed/esearch-esc-2024.json"));
  assert.equal(r.count, 12);
  assert.equal(r.ids.length, 8);
  assert.equal(r.ids[1], "39210723");
});

test("ESearch error and malformed payloads are rejected", () => {
  assert.throws(() => parseESearch("<html>"), HttpError);
  assert.throws(
    () => parseESearch('{"esearchresult":{"ERROR":"bad term"}}'),
    /bad term/,
  );
  assert.throws(() => parseESearch('{"header":{}}'), HttpError);
});

test("ESummary fixture yields normalized records", () => {
  const recs = parseESummary(fx("pubmed/esummary-esc-2024.json"));
  assert.equal(recs.length, 8);
  const af = recs.find((r) => r.pmid === "39210723")!;
  assert.match(
    af.title,
    /^2024 ESC Guidelines for the management of atrial fibrillation/,
  );
  assert.equal(af.doi, "10.1093/eurheartj/ehae176");
  assert.deepEqual(af.pubTypes, ["Journal Article", "Practice Guideline"]);
  assert.match(af.publicationDate!, /^2024-\d{2}-\d{2}$/);
  assert.ok(af.collectiveAuthors.includes("ESC Scientific Document Group"));
  const corr = recs.find((r) => r.pmid === "38383069")!;
  assert.deepEqual(corr.pubTypes, ["Published Erratum"]);
});

test("ESummary skips error records", () => {
  const recs = parseESummary(
    JSON.stringify({
      result: {
        uids: ["1", "2"],
        "1": { uid: "1", error: "cannot get document summary" },
        "2": { uid: "2", title: "T", pubtype: [], articleids: [] },
      },
    }),
  );
  assert.deepEqual(
    recs.map((r) => r.pmid),
    ["2"],
  );
});

test("ESummary reads NCBI Bookshelf records (NICE guidelines)", () => {
  const recs = parseESummary(fx("pubmed/esummary-nice-books.json"));
  const adhd = recs.find((r) => r.pmid === "29634174")!;
  assert.equal(
    adhd.title,
    "Attention deficit hyperactivity disorder: diagnosis and management",
  );
  assert.equal(adhd.bookAccession, "NBK493361");
  assert.equal(
    adhd.journal,
    "National Institute for Health and Care Excellence (NICE)",
  );
  assert.equal(adhd.publicationDate, "2019-09-01");
  assert.deepEqual(adhd.pubTypes, ["Review", "Practice Guideline"]);
  assert.equal(adhd.doi, undefined);
});

test("NICE book records link to the Bookshelf; reviews and evidence reviews are related", () => {
  const org = getOrganization(CATALOG, "int.nice-cocuk-ergen-psikiyatri")!;
  const pattern = new RegExp(org.pubmed!.titlePattern, "i");
  const recs = parseESummary(fx("pubmed/esummary-nice-books.json"));
  const docs = new Map(
    recs.map((r) => [
      r.pmid,
      toDiscoveredDocument(r, org, pattern, "2026-11-30T00:00:00Z"),
    ]),
  );
  const adhd = docs.get("29634174")!;
  assert.equal(adhd.relevance, "guideline");
  assert.equal(adhd.kind, "full-guideline");
  assert.equal(adhd.url, "https://www.ncbi.nlm.nih.gov/books/NBK493361/");
  assert.equal(docs.get("35192265")!.relevance, "related");
  assert.equal(docs.get("33211453")!.relevance, "related");
});

test("parsePubMedDate", () => {
  assert.equal(parsePubMedDate("2024/10/07 00:00", "2024 Oct 7"), "2024-10-07");
  assert.equal(parsePubMedDate(undefined, "2019 Winter"), "2019");
  assert.equal(parsePubMedDate(undefined, undefined), undefined);
});

test("PubMed client POSTs params, keeps api_key out of the URL, batches ESummary", async () => {
  const calls: HttpRequest[] = [];
  const http = new HttpClient(
    {
      async request(req) {
        calls.push(req);
        const text = req.url.endsWith("esearch.fcgi")
          ? JSON.stringify({
              esearchresult: {
                count: "450",
                idlist: Array.from({ length: 450 }, (_, i) => String(i + 1)),
              },
            })
          : JSON.stringify({ result: { uids: [] } });
        return { status: 200, text, header: () => null };
      },
    },
    defaultHttpOptions({ minIntervalMs: 0, sleep: async () => {} }),
  );
  const pm = new PubMedClient(http, { tool: "zgt", apiKey: "SECRET" });
  const s = await pm.search("x[ti]", { retmax: 500 });
  await pm.summaries(s.ids);
  assert.equal(calls.length, 1 + 3, "450 ids → 3 ESummary batches");
  for (const c of calls) {
    assert.equal(c.method, "POST");
    assert.ok(!c.url.includes("SECRET"));
    assert.ok(c.body!.includes("api_key=SECRET"));
    assert.ok(c.body!.includes("tool=zgt"));
  }
  assert.ok(new URLSearchParams(calls[0].body).get("term") === "x[ti]");
});

test("Crossref work fixture parses", () => {
  const w = parseCrossrefWork(fx("crossref/work-ehae176.json"));
  assert.equal(w.doi, "10.1093/eurheartj/ehae176");
  assert.equal(w.type, "journal-article");
  assert.equal(w.containerTitle, "European Heart Journal");
  assert.equal(w.published, "2024-08-30");
  assert.deepEqual(w.updatedBy, []);
});

test("Crossref update relations are normalized", () => {
  const w = parseCrossrefWork(
    JSON.stringify({
      message: {
        DOI: "10.1000/X",
        "updated-by": [
          { DOI: "10.1000/RET", type: "retraction" },
          { type: "x" },
        ],
        "update-to": [
          { DOI: "https://doi.org/10.1000/OLD", type: "correction" },
        ],
      },
    }),
  );
  assert.deepEqual(w.updatedBy, [{ doi: "10.1000/ret", type: "retraction" }]);
  assert.deepEqual(w.updateTo, [{ doi: "10.1000/old", type: "correction" }]);
});

test("Crossref client returns undefined on 404", async () => {
  const http = new HttpClient(
    {
      async request() {
        return { status: 404, text: "Resource not found.", header: () => null };
      },
    },
    defaultHttpOptions({ minIntervalMs: 0, sleep: async () => {} }),
  );
  assert.equal(
    await new CrossrefClient(http).getWork("10.1000/nope"),
    undefined,
  );
});
