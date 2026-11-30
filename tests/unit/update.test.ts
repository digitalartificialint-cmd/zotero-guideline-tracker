import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calculateMatchScore,
  deriveStatus,
  matchCandidates,
  normalizeDate,
  topicSimilarity,
  topicTokens,
  topicWeights,
} from "../../src/core/matcher.ts";
import type { CandidateMatch } from "../../src/core/matcher.ts";
import type { DiscoveredDocument, TrackedItem } from "../../src/core/models.ts";
import {
  parseArticleJson,
  parseIdConv,
  parseLatestVersion,
} from "../../src/providers/pmcOa.ts";
import {
  UpdateService,
  candidateId,
  inferOrganizations,
  organizationWords,
  statusFromStored,
} from "../../src/services/updateService.ts";
import { CATALOG } from "../../src/catalog/catalogData.ts";
import { JsonStorage, storagePaths } from "../../src/storage/jsonStorage.ts";
import { TrackingRepository } from "../../src/storage/repository.ts";
import { MemoryFs, join } from "./memoryFs.ts";

const ORG_WORDS = organizationWords(CATALOG);
const T0 = "2026-01-01T00:00:00.000Z";

function doc(
  over: Partial<DiscoveredDocument> & { id: string; title: string },
): DiscoveredDocument {
  return {
    organizationIds: ["int.esc"],
    pubTypes: ["Practice Guideline"],
    relevance: "guideline",
    kind: "full-guideline",
    publicationStatus: "final",
    classificationReasons: [],
    evidence: [],
    firstSeenAt: T0,
    lastSeenAt: T0,
    ...over,
  };
}

const AF2020 = doc({
  id: "pmid:32860505",
  pmid: "32860505",
  doi: "10.1093/eurheartj/ehaa612",
  title:
    "2020 ESC Guidelines for the diagnosis and management of atrial fibrillation developed in collaboration with the European Association for Cardio-Thoracic Surgery (EACTS).",
  publicationDate: "2021-02-01",
});
const AF2024 = doc({
  id: "pmid:39210723",
  pmid: "39210723",
  doi: "10.1093/eurheartj/ehae176",
  title:
    "2024 ESC Guidelines for the management of atrial fibrillation developed in collaboration with the European Association for Cardio-Thoracic Surgery (EACTS).",
  publicationDate: "2024-09-29",
});
const VHD2021 = doc({
  id: "pmid:34453165",
  pmid: "34453165",
  title:
    "2021 ESC/EACTS Guidelines for the management of valvular heart disease.",
  publicationDate: "2022-02-12",
});
const AF2024_CORR = doc({
  id: "pmid:39500000",
  pmid: "39500000",
  title:
    "Correction to: 2024 ESC Guidelines for the management of atrial fibrillation developed in collaboration with the European Association for Cardio-Thoracic Surgery (EACTS).",
  kind: "corrigendum",
  publicationDate: "2024-12-01",
});
const AF_FU = doc({
  id: "pmid:40000001",
  pmid: "40000001",
  title:
    "2026 Focused Update of the 2024 ESC Guidelines for the management of atrial fibrillation.",
  kind: "focused-update",
  publicationDate: "2026-08-30",
});
const AF_DRAFT = doc({
  id: "url:https://esc.org/af-draft.pdf",
  url: "https://esc.org/af-draft.pdf",
  title: "Atrial fibrillation guidelines 2027 draft for public consultation",
  kind: "draft",
  publicationStatus: "draft",
  publicationDate: "2027",
});
const KDIGO_AF = doc({
  id: "pmid:40000002",
  pmid: "40000002",
  organizationIds: ["int.kdigo"],
  title:
    "KDIGO 2026 guideline on atrial fibrillation in chronic kidney disease",
  publicationDate: "2026-05-01",
});

// ---- scoring and text ----

test("calculateMatchScore follows the §9 weights and rejects bad features", () => {
  assert.equal(
    calculateMatchScore({
      organization: 1,
      topic: 1,
      documentType: 1,
      title: 1,
      officialRelationship: 1,
    }),
    100,
  );
  assert.equal(
    calculateMatchScore({
      organization: 1,
      topic: 1,
      documentType: 1,
      title: 1,
      officialRelationship: 0,
    }),
    85,
    "without an official relationship the score stays below the strong threshold",
  );
  assert.throws(() =>
    calculateMatchScore({
      organization: 2,
      topic: 0,
      documentType: 0,
      title: 0,
      officialRelationship: 0,
    }),
  );
  assert.throws(() =>
    calculateMatchScore({
      organization: NaN,
      topic: 0,
      documentType: 0,
      title: 0,
      officialRelationship: 0,
    }),
  );
});

test("topic tokens drop years, organizations, co-authors and boilerplate", () => {
  assert.deepEqual(topicTokens(AF2020.title, ORG_WORDS), [
    "atrial",
    "fibrillation",
  ]);
  assert.deepEqual(topicTokens(AF2024.title, ORG_WORDS), [
    "atrial",
    "fibrillation",
  ]);
  assert.equal(
    topicSimilarity(
      topicTokens(AF2020.title, ORG_WORDS),
      topicTokens(VHD2021.title, ORG_WORDS),
    ),
    0,
  );
  assert.deepEqual(
    topicTokens("Türkiye Hepatit B Tanı ve Tedavi Kılavuzu", ORG_WORDS),
    ["hepatit", "b"],
  );
});

test("normalizeDate handles Zotero and free-text dates", () => {
  assert.equal(normalizeDate("2024-08-30"), "2024-08-30");
  assert.equal(normalizeDate("2024-00-00 2024"), "2024");
  assert.equal(normalizeDate("2024-08-00"), "2024-08");
  assert.equal(normalizeDate("August 30, 2024"), "2024");
  assert.equal(normalizeDate("n.d."), undefined);
});

// ---- matching ----

const trackedAF2020 = {
  title: AF2020.title,
  doi: AF2020.doi,
  pmid: AF2020.pmid,
  date: "2021-02-01",
  organizationIds: ["int.esc"],
  catalogId: AF2020.id,
};

test("newer full version of the same topic is a review candidate without official evidence", () => {
  const m = matchCandidates(
    trackedAF2020,
    [AF2020, AF2024, VHD2021],
    ORG_WORDS,
  );
  assert.deepEqual(
    m.map((x) => x.documentId),
    [AF2024.id],
  );
  assert.equal(m[0].relation, "newer-version");
  assert.ok(m[0].score >= 70 && m[0].score < 90, `score ${m[0].score}`);
  assert.match(m[0].reasons.join(" "), /manual review/);
});

test("a Crossref update relation makes the candidate strong", () => {
  const m = matchCandidates(
    {
      ...trackedAF2020,
      updatedBy: [{ doi: AF2024.doi!, type: "new_version" }],
    },
    [AF2024],
    ORG_WORDS,
  );
  assert.ok(m[0].score >= 90);
  assert.match(m[0].reasons.join(" "), /Crossref/);
});

test("other organization, older documents and the item itself are never candidates", () => {
  const trackedAF2024 = {
    ...trackedAF2020,
    title: AF2024.title,
    doi: AF2024.doi,
    pmid: AF2024.pmid,
    date: "2024-09-29",
    catalogId: AF2024.id,
  };
  const m = matchCandidates(
    trackedAF2024,
    [AF2020, AF2024, KDIGO_AF],
    ORG_WORDS,
  );
  assert.deepEqual(m, []);
});

test("correction notice of the tracked guideline is linked as a correction", () => {
  const trackedAF2024 = {
    ...trackedAF2020,
    title: AF2024.title,
    doi: AF2024.doi,
    pmid: AF2024.pmid,
    date: "2024-09-29",
    catalogId: AF2024.id,
  };
  const m = matchCandidates(
    trackedAF2024,
    [AF2024_CORR, AF_FU, AF_DRAFT],
    ORG_WORDS,
  );
  const byId = new Map(m.map((x) => [x.documentId, x]));
  assert.equal(byId.get(AF2024_CORR.id)?.relation, "correction");
  assert.equal(byId.get(AF_FU.id)?.kind, "focused-update");
  assert.equal(byId.get(AF_DRAFT.id)?.kind, "draft");
  assert.match(byId.get(AF_DRAFT.id)!.reasons.join(" "), /does not replace/);
});

test("unknown organization yields no candidates", () => {
  assert.deepEqual(
    matchCandidates(
      { ...trackedAF2020, organizationIds: [] },
      [AF2024],
      ORG_WORDS,
    ),
    [],
  );
});

// ---- status rules ----

const cm = (over: Partial<CandidateMatch>): CandidateMatch => ({
  documentId: "d",
  score: 80,
  kind: "full-guideline",
  relation: "newer-version",
  features: {
    organization: 1,
    topic: 1,
    documentType: 1,
    title: 0.5,
    officialRelationship: 0,
  },
  reasons: [],
  ...over,
});

test("status rules: draft, focused update, official, accepted, failed checks", () => {
  const ok = { checkComplete: true, trackedWithdrawn: false };
  assert.equal(deriveStatus([], ok).status, "current");
  assert.equal(
    deriveStatus([], { ...ok, checkComplete: false }).status,
    "unknown",
    "failed check is not current",
  );
  assert.equal(
    deriveStatus([{ match: cm({ score: 95 }), status: "pending" }], ok).status,
    "update-available",
  );
  assert.equal(
    deriveStatus([{ match: cm({ score: 85 }), status: "pending" }], ok).status,
    "review-required",
  );
  assert.equal(
    deriveStatus(
      [{ match: cm({ kind: "draft", score: 95 }), status: "pending" }],
      ok,
    ).status,
    "review-required",
    "draft never makes an update available",
  );
  assert.equal(
    deriveStatus(
      [{ match: cm({ kind: "focused-update", score: 80 }), status: "pending" }],
      ok,
    ).status,
    "partial-update",
  );
  assert.equal(
    deriveStatus(
      [
        {
          match: cm({ kind: "executive-summary", score: 65 }),
          status: "pending",
        },
      ],
      ok,
    ).status,
    "current",
    "summary is not a revision",
  );
  assert.equal(
    deriveStatus([{ match: cm({ score: 85 }), status: "rejected" }], ok).status,
    "current",
  );
  assert.equal(
    deriveStatus([{ match: cm({ score: 85 }), status: "accepted" }], ok).status,
    "superseded",
  );
  assert.equal(
    deriveStatus(
      [{ match: cm({ kind: "focused-update" }), status: "accepted" }],
      ok,
    ).status,
    "current",
    "accepted focused update does not supersede the guideline",
  );
  assert.equal(
    deriveStatus([], { ...ok, trackedWithdrawn: true }).status,
    "withdrawn",
  );
});

test("inferOrganizations from titles of items that are not in the catalog", () => {
  assert.deepEqual(inferOrganizations(AF2024.title, CATALOG), ["int.esc"]);
  assert.ok(
    inferOrganizations(
      "KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease",
      CATALOG,
    ).includes("int.kdigo"),
  );
  assert.deepEqual(
    inferOrganizations("A randomized trial of something", CATALOG),
    [],
  );
  // NICE titles name no organization: the NICE pattern must not claim them.
  assert.deepEqual(
    inferOrganizations(
      "Attention deficit hyperactivity disorder: diagnosis and management",
      CATALOG,
    ).filter((id) => id.startsWith("int.nice")),
    [],
  );
});

// ---- PMC Open Access parsers ----

test("PMC ID converter, bucket listing and article metadata", () => {
  assert.equal(
    parseIdConv(
      '{"status":"ok","records":[{"pmid":39210723,"requested-id":"39210723","status":"error","errmsg":"Identifier not found in PMC"},{"doi":"10.3390/x","pmcid":"PMC13805407","pmid":43091445}]}',
    ),
    "PMC13805407",
  );
  assert.equal(parseIdConv('{"status":"error"}'), undefined);
  assert.equal(parseIdConv("<html>"), undefined);
  const xml =
    "<ListBucketResult><Contents><Key>PMC1380540.1/PMC1380540.1.json</Key></Contents>" +
    "<Contents><Key>PMC1380540.1/PMC1380540.1.pdf</Key></Contents>" +
    "<Contents><Key>PMC1380540.3/PMC1380540.3.json</Key></Contents>" +
    "<Contents><Key>PMC1380540.2/PMC1380540.2.json</Key></Contents></ListBucketResult>";
  assert.equal(parseLatestVersion(xml, "PMC1380540"), "PMC1380540.3");
  assert.equal(parseLatestVersion("<x/>", "PMC1"), undefined);
  const info = parseArticleJson(
    JSON.stringify({
      pmcid: "PMC13805407",
      is_pmc_openaccess: true,
      is_manuscript: false,
      is_retracted: false,
      license_code: "CC BY",
      pdf_url: "s3://pmc-oa-opendata/PMC13805407.1/PMC13805407.1.pdf?md5=88e4",
    }),
  );
  assert.deepEqual(info, {
    pmcid: "PMC13805407",
    openAccess: true,
    manuscript: false,
    retracted: false,
    license: "CC BY",
    pdfUrl:
      "https://pmc-oa-opendata.s3.amazonaws.com/PMC13805407.1/PMC13805407.1.pdf",
  });
});

// ---- update service ----

async function setup(tracked: TrackedItem[], docs: DiscoveredDocument[]) {
  const repo = new TrackingRepository(
    new JsonStorage(new MemoryFs(), storagePaths("/u", join)),
  );
  await repo.init();
  for (const t of tracked) await repo.addTracked(t);
  for (const org of ["int.esc", "int.kdigo"])
    await repo.applyDiscovery(
      docs.filter((d) => d.organizationIds.includes(org)),
      {
        organizationId: org,
        lastCheckedAt: T0,
        lastSuccessfulCheckAt: T0,
        complete: true,
        resultCount: 0,
        warnings: [],
      },
    );
  return repo;
}

const trackedItem: TrackedItem = {
  libraryId: 1,
  itemKey: "AF2020AA",
  title: AF2020.title,
  doi: AF2020.doi,
  pmid: AF2020.pmid,
  date: "2021-02-01",
  trackedAt: T0,
};

test("update check stores family, versions, candidates and status; decisions survive re-checks", async () => {
  const repo = await setup([trackedItem], [AF2020, AF2024, VHD2021]);
  let runs = 0;
  const svc = new UpdateService({
    repository: repo,
    catalog: CATALOG,
    discovery: {
      run: async (orgs) => {
        runs++;
        assert.deepEqual(
          orgs.map((o) => o.id),
          ["int.esc"],
        );
        return {
          status: "finished",
          startedAt: T0,
          finishedAt: T0,
          results: [
            {
              organizationId: "int.esc",
              ok: true,
              complete: true,
              found: 3,
              guidelines: 3,
              added: 0,
              warnings: [],
            },
          ],
          crossrefChecked: 0,
          crossrefFailed: 0,
        };
      },
    },
    crossref: { getWork: async () => ({ updateTo: [], updatedBy: [] }) },
    now: () => new Date("2026-11-30T10:00:00Z"),
  });
  const s1 = await svc.check(repo.listTracked(), { refreshCatalog: true });
  assert.equal(runs, 1);
  assert.equal(s1.items[0].status, "review-required");
  assert.equal(s1.items[0].newCandidates, 1);
  const t = repo.getTracked(1, "AF2020AA")!;
  assert.equal(t.familyId, "int.esc:atrial-fibrillation");
  assert.equal(t.lastSuccessfulCheckAt, "2026-11-30T10:00:00.000Z");
  assert.equal(repo.listFamilies().length, 1);
  assert.deepEqual(
    repo
      .listVersions()
      .map((v) => v.id)
      .sort(),
    ["doc:pmid:39210723", "item:1/AF2020AA"],
  );
  const cid = candidateId(trackedItem, AF2024.id);

  await repo.decideCandidate(cid, "rejected", { now: T0 });
  const s2 = await svc.check(repo.listTracked(), { refreshCatalog: false });
  assert.equal(s2.items[0].newCandidates, 0);
  assert.equal(
    s2.items[0].status,
    "current",
    "rejected candidate stays rejected",
  );
  assert.equal(repo.listCandidates()[0].status, "rejected");

  await repo.decideCandidate(cid, "accepted", {
    now: T0,
    acceptedItemKey: "AF2024BB",
  });
  const s3 = await svc.check(repo.listTracked(), { refreshCatalog: false });
  assert.equal(s3.items[0].status, "superseded");
  assert.equal(
    statusFromStored(
      repo.getTracked(1, "AF2020AA")!,
      repo.listCandidates(),
      false,
    ).status,
    "superseded",
  );
});

test("failed catalog or Crossref check never reports current", async () => {
  const repo = await setup([trackedItem], [AF2020]);
  const svc = new UpdateService({
    repository: repo,
    catalog: CATALOG,
    discovery: {
      run: async () => ({
        status: "finished",
        startedAt: T0,
        finishedAt: T0,
        results: [
          {
            organizationId: "int.esc",
            ok: false,
            complete: false,
            found: 0,
            guidelines: 0,
            added: 0,
            warnings: [],
            error: "HTTP 503",
          },
        ],
        crossrefChecked: 0,
        crossrefFailed: 0,
      }),
    },
  });
  const s = await svc.check(repo.listTracked(), { refreshCatalog: true });
  assert.equal(s.items[0].status, "unknown");
  assert.deepEqual(s.catalogErrors, ["int.esc: HTTP 503"]);
  assert.match(
    repo.getTracked(1, "AF2020AA")!.statusReasons!.join(" "),
    /incomplete or failed/,
  );

  const svc2 = new UpdateService({
    repository: repo,
    catalog: CATALOG,
    crossref: {
      getWork: async () => {
        throw new Error("offline");
      },
    },
  });
  const s2 = await svc2.check(repo.listTracked(), { refreshCatalog: false });
  assert.equal(s2.items[0].status, "unknown");
});

test("Crossref retraction of the tracked DOI makes it withdrawn", async () => {
  const repo = await setup([trackedItem], [AF2020]);
  const svc = new UpdateService({
    repository: repo,
    catalog: CATALOG,
    crossref: {
      getWork: async () => ({
        updateTo: [],
        updatedBy: [{ doi: "10.1/r", type: "retraction" }],
      }),
    },
  });
  const s = await svc.check(repo.listTracked(), { refreshCatalog: false });
  assert.equal(s.items[0].status, "withdrawn");
});

test("an item whose organization cannot be identified is unknown, not current", async () => {
  const other: TrackedItem = {
    libraryId: 1,
    itemKey: "XXXX1111",
    title: "Some local hospital protocol",
    trackedAt: T0,
  };
  const repo = await setup([other], [AF2020]);
  const svc = new UpdateService({ repository: repo, catalog: CATALOG });
  const s = await svc.check(repo.listTracked(), { refreshCatalog: false });
  assert.equal(s.items[0].status, "unknown");
  assert.match(
    repo.getTracked(1, "XXXX1111")!.statusReasons!.join(" "),
    /organization could not be identified/,
  );
});

test("two checks at once are refused", async () => {
  const repo = await setup([trackedItem], [AF2020]);
  let release!: () => void;
  const svc = new UpdateService({
    repository: repo,
    catalog: CATALOG,
    crossref: {
      getWork: () => new Promise((r) => (release = () => r(undefined))),
    },
  });
  const first = svc.check(repo.listTracked(), { refreshCatalog: false });
  await assert.rejects(
    svc.check(repo.listTracked(), { refreshCatalog: false }),
    /already running/,
  );
  release();
  await first;
});

test("hepatitis B and hepatitis C guidelines are different topics", () => {
  const b = topicTokens("Türkiye Hepatit B Tanı ve Tedavi Kılavuzu", ORG_WORDS);
  const c = topicTokens("Türkiye Hepatit C Tanı ve Tedavi Kılavuzu", ORG_WORDS);
  assert.ok(topicSimilarity(b, c) < 0.5, String(topicSimilarity(b, c)));
});

test("type 1 and type 2 diabetes are different topics; numbering is kept", () => {
  const t1 = topicTokens("Management of type 1 diabetes in adults", ORG_WORDS);
  const t2 = topicTokens("Management of type 2 diabetes, 2026", ORG_WORDS);
  assert.ok(t1.includes("1") && !t2.includes("2026"));
  assert.ok(topicSimilarity(t1, t2) < 0.5);
});

test("topic words that are also in organization names are kept", () => {
  const ph = topicTokens(
    "2015 ESC/ERS Guidelines for the diagnosis and treatment of pulmonary hypertension: The Joint Task Force for the Diagnosis and Treatment of Pulmonary Hypertension of the European Society of Cardiology (ESC) and the European Respiratory Society (ERS).",
    ORG_WORDS,
  );
  const pe = topicTokens(
    "2019 ESC Guidelines for the diagnosis and management of acute pulmonary embolism developed in collaboration with the European Respiratory Society (ERS).",
    ORG_WORDS,
  );
  assert.deepEqual(ph, ["pulmonary", "hypertension"]);
  assert.ok(topicSimilarity(ph, pe) < 0.5);
});

test("a correction of a different edition is not a correction of the tracked one", () => {
  const tracked2015 = {
    title: "2015 ESC Guidelines for the management of infective endocarditis.",
    date: "2015-11-01",
    organizationIds: ["int.esc"],
  };
  const corr2023 = doc({
    id: "pmid:1",
    pmid: "1",
    kind: "corrigendum",
    title:
      "Correction to: 2023 ESC Guidelines for the management of endocarditis.",
    publicationDate: "2024-01-01",
  });
  assert.deepEqual(matchCandidates(tracked2015, [corr2023], ORG_WORDS), []);
});

test("weights from an organization's own titles separate its series", () => {
  const W = ["KDIGO", "ADA", "WAO"];
  const titles = [
    "KDIGO 2018 Clinical Practice Guideline for the Prevention, Diagnosis, Evaluation, and Treatment of Hepatitis C in Chronic Kidney Disease.",
    "KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease.",
    "KDIGO 2017 Clinical Practice Guideline Update for the Diagnosis, Evaluation, Prevention, and Treatment of Chronic Kidney Disease-Mineral and Bone Disorder (CKD-MBD).",
    "KDIGO 2021 Clinical Practice Guideline for the Management of Blood Pressure in Chronic Kidney Disease.",
    "KDIGO 2020 Clinical Practice Guideline for Diabetes Management in Chronic Kidney Disease.",
    "KDIGO 2021 Clinical Practice Guideline for the Management of Glomerular Diseases.",
    "KDIGO 2012 Clinical Practice Guideline for Anemia in Chronic Kidney Disease.",
    "KDIGO 2012 Clinical Practice Guideline for Acute Kidney Injury.",
    "13. Management of Diabetes in Pregnancy: Standards of Medical Care in Diabetes-2018.",
    "15. Diabetes Advocacy: Standards of Medical Care in Diabetes-2018.",
    "World Allergy Organization-McMaster University Guidelines for Allergic Disease Prevention (GLAD-P): Probiotics.",
    "World Allergy Organization-McMaster University Guidelines for Allergic Disease Prevention (GLAD-P): Prebiotics.",
  ];
  const t = titles.map((x) => topicTokens(x, W));
  const w = topicWeights(t);
  const [hcv, ckd, mbd, , , , , , preg, adv, pro, pre] = t;
  // A narrower guideline is not an edition of the broad one.
  assert.ok(topicSimilarity(hcv, ckd, w) < 0.6);
  assert.ok(topicSimilarity(mbd, ckd, w) < 0.6);
  // Section numbers and series boilerplate do not make sections alike.
  assert.ok(!preg.includes("13") && !preg.includes("standards"));
  assert.ok(topicSimilarity(preg, adv, w) < 0.6);
  assert.ok(topicSimilarity(pro, pre, w) < 0.6);
  // The same topic still matches.
  assert.equal(topicSimilarity(hcv, hcv, w), 1);
});
