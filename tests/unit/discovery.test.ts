import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DiscoveryBusyError,
  DiscoveryService,
  buildTerm,
} from "../../src/services/discoveryService.ts";
import type {
  CrossrefLike,
  PubMedLike,
} from "../../src/services/discoveryService.ts";
import type { Organization } from "../../src/catalog/types.ts";
import type { PubMedSummary } from "../../src/providers/pubmed.ts";
import { mergeDiscovered } from "../../src/core/dedup.ts";
import { JsonStorage, storagePaths } from "../../src/storage/jsonStorage.ts";
import { TrackingRepository } from "../../src/storage/repository.ts";
import { MemoryFs, join } from "./memoryFs.ts";

const PG = ["Journal Article", "Practice Guideline"];
const orgA: Organization = {
  id: "int.a",
  group: "int",
  shortName: "A",
  name: "Org A",
  specialties: ["x"],
  status: "configured",
  method: "pubmed",
  pubmed: { term: "A[ti]", titlePattern: "^\\d{4} A guidelines" },
};
const orgB: Organization = {
  ...orgA,
  id: "int.b",
  shortName: "B",
  pubmed: { term: "B[ti]", titlePattern: "A/B guidelines" },
};
const plannedOrg: Organization = {
  ...orgA,
  id: "tr.p",
  group: "tr",
  status: "planned",
  method: "site",
  pubmed: undefined,
};

function sum(
  pmid: string,
  title: string,
  extra: Partial<PubMedSummary> = {},
): PubMedSummary {
  return {
    pmid,
    title,
    pubTypes: PG,
    collectiveAuthors: [],
    doi: `10.1000/${pmid}`,
    publicationDate: "2025-01-01",
    ...extra,
  };
}

function fakePubMed(
  byTerm: Record<string, { count?: number; docs: PubMedSummary[] } | Error>,
) {
  const searches: string[] = [];
  const pm: PubMedLike = {
    async search(term, { retmax }) {
      searches.push(term);
      const key = Object.keys(byTerm).find((k) => term.startsWith(`(${k})`))!;
      const v = byTerm[key];
      if (v instanceof Error) throw v;
      const ids = v.docs.map((d) => d.pmid).slice(0, retmax);
      return { count: v.count ?? ids.length, ids };
    },
    async summaries(ids) {
      const all = Object.values(byTerm).flatMap((v) =>
        v instanceof Error ? [] : v.docs,
      );
      return ids.map((id) => all.find((d) => d.pmid === id)!).filter(Boolean);
    },
  };
  return { pm, searches };
}

async function newRepo(fs = new MemoryFs()) {
  const repo = new TrackingRepository(
    new JsonStorage(fs, storagePaths("/d", join)),
  );
  await repo.init();
  return { repo, fs };
}

const now = () => new Date("2026-11-30T12:00:00.000Z");

test("buildTerm appends the date limit", () => {
  assert.equal(buildTerm(orgA, 2010), "(A[ti]) AND 2010:3000[dp]");
});

test("discovery stores classified documents and organization checks", async () => {
  const { repo, fs } = await newRepo();
  const { pm, searches } = fakePubMed({
    "A[ti]": {
      docs: [
        sum("1", "2025 A guidelines for X."),
        sum("2", "Comment on the 2025 A guidelines", { pubTypes: ["Comment"] }),
      ],
    },
  });
  const svc = new DiscoveryService({ pubmed: pm, repository: repo, now });
  const s = await svc.run([orgA, plannedOrg]);
  assert.equal(s.status, "finished");
  assert.equal(searches.length, 1, "planned organizations are skipped");
  assert.deepEqual(s.results[0], {
    organizationId: "int.a",
    ok: true,
    complete: true,
    found: 2,
    guidelines: 1,
    added: 2,
    warnings: [],
  });
  const docs = repo.listDiscovered();
  assert.equal(docs.find((d) => d.pmid === "1")!.kind, "full-guideline");
  assert.equal(docs.find((d) => d.pmid === "2")!.relevance, "related");
  const check = repo.getOrganizationCheck("int.a")!;
  assert.equal(check.lastSuccessfulCheckAt, "2026-11-30T12:00:00.000Z");
  // persisted
  const { repo: again } = await newRepo(fs);
  assert.equal(again.listDiscovered().length, 2);
});

test("records of another publisher are left out (WHO on the Bookshelf)", async () => {
  const { repo } = await newRepo();
  const who: Organization = {
    ...orgA,
    id: "int.who-x",
    shortName: "WHO — X",
    pubmed: {
      term: "W[ti]",
      titlePattern: ".+",
      anonymousTitles: true,
      publisherPattern: "^World Health Organization",
    },
  };
  const book = { doi: undefined, pubTypes: ["Review", "Practice Guideline"] };
  const { pm } = fakePubMed({
    "W[ti]": {
      docs: [
        sum("1", "WHO guideline on X", {
          ...book,
          journal: "World Health Organization",
        }),
        sum("2", "X: diagnosis and management", {
          ...book,
          journal: "National Institute for Health and Care Excellence (NICE)",
        }),
        sum("3", "X in practice", {
          journal: "World Health Organization",
          doi: undefined,
          pubTypes: ["Review"],
        }),
      ],
    },
  });
  await new DiscoveryService({ pubmed: pm, repository: repo, now }).run([who]);
  const docs = repo.listDiscovered();
  assert.deepEqual(docs.map((d) => d.pmid).sort(), ["1", "3"]);
  assert.equal(docs.find((d) => d.pmid === "1")!.relevance, "guideline");
  // anonymous titles: not tagged as a guideline by PubMed -> related
  assert.equal(docs.find((d) => d.pmid === "3")!.relevance, "related");
});

test("a second run does not duplicate and joint documents get both organizations", async () => {
  const { repo } = await newRepo();
  const joint = sum("3", "2025 A/B guidelines for Y.");
  const { pm } = fakePubMed({
    "A[ti]": { docs: [sum("1", "2025 A guidelines for X."), joint] },
    "B[ti]": { docs: [joint] },
  });
  const svc = new DiscoveryService({ pubmed: pm, repository: repo, now });
  await svc.run([orgA, orgB]);
  const second = await svc.run([orgA, orgB]);
  assert.equal(
    second.results.reduce((n, r) => n + r.added, 0),
    0,
  );
  const docs = repo.listDiscovered();
  assert.equal(docs.length, 2);
  const j = docs.find((d) => d.pmid === "3")!;
  assert.deepEqual(j.organizationIds.sort(), ["int.a", "int.b"]);
  assert.equal(
    j.relevance,
    "guideline",
    "guideline for at least one organization",
  );
});

test("truncated results are marked incomplete", async () => {
  const { repo } = await newRepo();
  const { pm } = fakePubMed({
    "A[ti]": { count: 5000, docs: [sum("1", "2025 A guidelines for X.")] },
  });
  const r = (
    await new DiscoveryService({ pubmed: pm, repository: repo, now }).run([
      orgA,
    ])
  ).results[0];
  assert.equal(r.complete, false);
  assert.match(r.warnings[0], /5000/);
  assert.equal(
    repo.getOrganizationCheck("int.a")!.lastSuccessfulCheckAt,
    undefined,
  );
});

test("provider failure is isolated and keeps the last successful check", async () => {
  const { repo } = await newRepo();
  const ok = fakePubMed({
    "A[ti]": { docs: [sum("1", "2025 A guidelines for X.")] },
    "B[ti]": { docs: [] },
  });
  await new DiscoveryService({ pubmed: ok.pm, repository: repo, now }).run([
    orgA,
    orgB,
  ]);
  const failing = fakePubMed({
    "A[ti]": new Error("HTTP 503"),
    "B[ti]": { docs: [sum("9", "2025 A/B guidelines for Z.")] },
  });
  const later = () => new Date("2026-12-01T12:00:00.000Z");
  const s = await new DiscoveryService({
    pubmed: failing.pm,
    repository: repo,
    now: later,
  }).run([orgA, orgB]);
  assert.equal(s.results[0].ok, false);
  assert.equal(s.results[0].error, "PubMed: HTTP 503");
  assert.equal(s.results[1].ok, true, "other organizations still run");
  const check = repo.getOrganizationCheck("int.a")!;
  assert.equal(check.complete, false);
  assert.equal(check.lastCheckedAt, "2026-12-01T12:00:00.000Z");
  assert.equal(check.lastSuccessfulCheckAt, "2026-11-30T12:00:00.000Z");
  assert.equal(
    repo.listDiscovered().filter((d) => d.pmid === "1").length,
    1,
    "old data kept",
  );
});

test("overlapping runs are rejected", async () => {
  const { repo } = await newRepo();
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const pm: PubMedLike = {
    async search() {
      await gate;
      return { count: 0, ids: [] };
    },
    async summaries() {
      return [];
    },
  };
  const svc = new DiscoveryService({ pubmed: pm, repository: repo, now });
  const first = svc.run([orgA]);
  await assert.rejects(svc.run([orgA]), DiscoveryBusyError);
  release();
  await first;
  assert.equal(svc.isRunning, false);
});

test("cancellation stops between organizations", async () => {
  const { repo } = await newRepo();
  const signal = { cancelled: false };
  const { pm, searches } = fakePubMed({
    "A[ti]": { docs: [] },
    "B[ti]": { docs: [] },
  });
  const s = await new DiscoveryService({
    pubmed: pm,
    repository: repo,
    now,
  }).run([orgA, orgB], {
    signal,
    onProgress: () => (signal.cancelled = true),
  });
  assert.equal(s.status, "cancelled");
  assert.equal(searches.length, 1);
});

test("Crossref enrichment is limited and flags retractions", async () => {
  const { repo } = await newRepo();
  const { pm } = fakePubMed({
    "A[ti]": {
      docs: [
        sum("1", "2025 A guidelines for X."),
        sum("2", "2024 A guidelines for Y."),
        sum("3", "2023 A guidelines for Z."),
      ],
    },
  });
  const looked: string[] = [];
  const crossref: CrossrefLike = {
    async getWork(doi) {
      looked.push(doi);
      if (doi === "10.1000/1")
        return {
          doi,
          type: "journal-article",
          updateTo: [],
          updatedBy: [{ doi: "10.1000/r", type: "retraction" }],
        };
      if (doi === "10.1000/2") throw new Error("timeout");
      return undefined;
    },
  };
  const s = await new DiscoveryService({
    pubmed: pm,
    crossref,
    repository: repo,
    now,
  }).run([orgA], { crossrefLimit: 2 });
  assert.equal(looked.length, 2);
  assert.equal(s.crossrefChecked, 1);
  assert.equal(s.crossrefFailed, 1);
  const d1 = repo.listDiscovered().find((d) => d.pmid === "1")!;
  assert.equal(d1.publicationStatus, "withdrawn");
  assert.match(
    d1.classificationReasons.join(" "),
    /retraction notice 10\.1000\/r/,
  );
  assert.equal(
    repo.listDiscovered().find((d) => d.pmid === "2")!.crossref,
    undefined,
    "failed lookup is retried later",
  );
});

test("mergeDiscovered never merges different DOIs/PMIDs", () => {
  const base = {
    organizationIds: ["int.a"],
    title: "T",
    pubTypes: [],
    relevance: "guideline" as const,
    kind: "full-guideline" as const,
    publicationStatus: "final" as const,
    classificationReasons: [],
    evidence: [],
    firstSeenAt: "a",
    lastSeenAt: "a",
  };
  const a = { ...base, id: "pmid:1", pmid: "1", doi: "10.1000/a" };
  const parallel = { ...base, id: "pmid:2", pmid: "2", doi: "10.2/a" };
  const sameDoiNoPmid = {
    ...base,
    id: "doi:10.1000/a",
    doi: "10.1000/a",
    organizationIds: ["int.b"],
  };
  const r = mergeDiscovered([a], [parallel, sameDoiNoPmid]);
  assert.equal(r.documents.length, 2);
  assert.deepEqual(r.addedIds, ["pmid:2"]);
  assert.deepEqual(r.documents[0].organizationIds, ["int.a", "int.b"]);
});

// ---- website discovery ----

test("site documents get url ids, sinceYear filtering and merge across runs", async () => {
  const { toSiteDiscoveredDocument } =
    await import("../../src/services/discoveryService.ts");
  const siteOrg: Organization = {
    id: "tr.s",
    group: "tr",
    shortName: "S",
    name: "Site Derneği",
    specialties: ["x"],
    status: "configured",
    method: "site",
    site: {
      listUrls: ["https://s.org/k"],
      linkPattern: "pdf",
      guidelinePattern: "kılavuz",
      language: "tr",
    },
  };
  let call = 0;
  const site = {
    async discover() {
      call++;
      return {
        complete: true,
        warnings: [],
        documents: [
          {
            url: "http://S.org/a.pdf",
            pdfUrl: call === 1 ? "http://S.org/a.pdf" : undefined,
            title: call === 1 ? "A Kılavuzu 2024" : "A Kılavuzu 2024 (güncel)",
            year: "2024",
            sourcePage: "https://s.org/k",
          },
          {
            url: "https://s.org/old.pdf",
            title: "Eski Kılavuz 2005",
            year: "2005",
            sourcePage: "https://s.org/k",
          },
        ],
      };
    },
  };
  const repo = new TrackingRepository(
    new JsonStorage(new MemoryFs(), storagePaths("/d", join)),
  );
  await repo.init();
  const svc = new DiscoveryService({
    pubmed: {
      search: async () => assert.fail("no PubMed"),
      summaries: async () => [],
    },
    site,
    repository: repo,
  });
  const s1 = await svc.run([siteOrg]);
  assert.equal(s1.results[0].ok, true);
  assert.equal(s1.results[0].found, 1, "2005 document is before sinceYear");
  let docs = repo.listDiscovered();
  assert.equal(docs.length, 1);
  assert.equal(docs[0].id, "url:https://s.org/a.pdf");
  assert.equal(docs[0].relevance, "guideline");
  assert.equal(docs[0].language, "tr");
  assert.equal(docs[0].pdfUrl, "http://S.org/a.pdf");

  const s2 = await svc.run([siteOrg]);
  assert.equal(s2.results[0].added, 0, "same URL is merged, not duplicated");
  docs = repo.listDiscovered();
  assert.equal(docs.length, 1);
  assert.equal(docs[0].title, "A Kılavuzu 2024 (güncel)");
  assert.equal(
    docs[0].pdfUrl,
    undefined,
    "PDF permission follows the latest run",
  );

  assert.equal(
    toSiteDiscoveredDocument(
      {
        url: "https://s.org/x",
        title: "Duyuru",
        sourcePage: "https://s.org/k",
      },
      siteOrg,
      "2026-01-01T00:00:00.000Z",
    ).relevance,
    "related",
  );
});

test("an organization with PubMed and site keeps PubMed results when the site fails", async () => {
  const both: Organization = {
    ...orgA,
    id: "tr.both",
    group: "tr",
    site: {
      listUrls: ["https://x.org"],
      linkPattern: "pdf",
      guidelinePattern: "x",
    },
  };
  const repo = new TrackingRepository(
    new JsonStorage(new MemoryFs(), storagePaths("/d", join)),
  );
  await repo.init();
  const svc = new DiscoveryService({
    pubmed: {
      search: async () => ({ count: 1, ids: ["11"] }),
      summaries: async () => [
        { pmid: "11", title: "2024 A guidelines on x", pubTypes: PG },
      ],
    },
    site: {
      discover: async () => {
        throw new Error("HTTP 500");
      },
    },
    repository: repo,
  });
  const s = await svc.run([both]);
  assert.equal(s.results[0].ok, false);
  assert.equal(s.results[0].found, 1);
  assert.match(s.results[0].error!, /^Site: HTTP 500/);
  assert.equal(repo.listDiscovered().length, 1);
  assert.equal(repo.getOrganizationCheck("tr.both")?.complete, false);
});
