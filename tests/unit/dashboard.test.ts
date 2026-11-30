import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildRows,
  countRows,
  documentUrl,
  evidenceLines,
  filterRows,
  officialUrl,
  organizationOptions,
  sourceProblems,
  versionHistory,
} from "../../src/ui/dashboardModel.ts";
import type { DashboardData } from "../../src/ui/dashboardModel.ts";
import type {
  GuidelineVersion,
  OrganizationCheck,
  TrackedItem,
  UpdateCandidate,
} from "../../src/core/models.ts";
import type { Organization } from "../../src/catalog/types.ts";

const org = (
  id: string,
  shortName: string,
  extra: Partial<Organization> = {},
): Organization => ({
  id,
  group: "int",
  shortName,
  name: `${shortName} society`,
  specialties: [],
  status: "configured",
  method: "pubmed",
  ...extra,
});

const ORGS = [
  org("int.esc", "ESC", { officialUrl: "https://www.escardio.org/" }),
  org("int.kdigo", "KDIGO"),
  org("tr.tkd", "TKD", { method: "site", group: "tr" }),
  org("tr.ttod", "TTOD", { status: "planned", method: "site", group: "tr" }),
];

const tracked = (
  key: string,
  title: string,
  extra: Partial<TrackedItem> = {},
): TrackedItem => ({
  libraryId: 1,
  itemKey: key,
  title,
  trackedAt: "2026-01-01T00:00:00Z",
  ...extra,
});

const cand = (
  key: string,
  doc: string,
  extra: Partial<UpdateCandidate> = {},
): UpdateCandidate => ({
  id: `1/${key}|${doc}`,
  familyId: "int.esc:af",
  previousVersionId: `item:1/${key}`,
  candidateVersionId: `doc:${doc}`,
  confidence: 80,
  reasons: ["same topic"],
  status: "pending",
  detectedAt: "2026-02-01T00:00:00Z",
  libraryId: 1,
  itemKey: key,
  documentId: doc,
  kind: "full-guideline",
  relation: "newer-version",
  features: {
    organization: 1,
    topic: 0.9,
    documentType: 1,
    title: 0.6,
    officialRelationship: 0,
  },
  ...extra,
});

const version = (
  id: string,
  extra: Partial<GuidelineVersion> = {},
): GuidelineVersion => ({
  id,
  familyId: "int.esc:af",
  title: id,
  kind: "full-guideline",
  publicationStatus: "final",
  evidence: [],
  discoveredAt: "2026-01-01T00:00:00Z",
  ...extra,
});

function data(over: Partial<DashboardData> = {}): DashboardData {
  const checks: Record<string, OrganizationCheck> = {
    "int.esc": {
      organizationId: "int.esc",
      lastCheckedAt: "2026-03-01T00:00:00Z",
      lastSuccessfulCheckAt: "2026-03-01T00:00:00Z",
      complete: true,
      resultCount: 10,
      warnings: [],
    },
    "int.kdigo": {
      organizationId: "int.kdigo",
      lastCheckedAt: "2026-03-01T00:00:00Z",
      complete: false,
      resultCount: 0,
      warnings: [],
      error: "PubMed: HTTP 503",
    },
    "tr.tkd": {
      organizationId: "tr.tkd",
      lastCheckedAt: "2026-03-01T00:00:00Z",
      lastSuccessfulCheckAt: "2026-03-01T00:00:00Z",
      complete: false,
      resultCount: 5,
      warnings: ["one page could not be read"],
    },
  };
  return {
    tracked: [
      tracked("AF2020", "2020 ESC Guidelines for atrial fibrillation", {
        status: "review-required",
        organizationIds: ["int.esc"],
        familyId: "int.esc:af",
        date: "2020",
        doi: "10.1/af2020",
        lastCheckedAt: "2026-03-01T00:00:00Z",
        lastSuccessfulCheckAt: "2026-03-01T00:00:00Z",
      }),
      tracked("HF2021", "2021 ESC Guidelines for heart failure", {
        status: "current",
        organizationIds: ["int.esc"],
        lastCheckedAt: "2026-03-02T00:00:00Z",
        lastSuccessfulCheckAt: "2026-03-02T00:00:00Z",
      }),
      tracked("CKD", "KDIGO CKD guideline", {
        status: "unknown",
        organizationIds: ["int.kdigo"],
        lastCheckedAt: "2026-03-03T00:00:00Z",
      }),
      tracked("ONK", "Türk onkoloji kılavuzu", {
        organizationIds: ["tr.ttod", "tr.tkd"],
      }),
    ],
    candidates: [
      cand("AF2020", "pmid:2", { confidence: 75 }),
      cand("AF2020", "pmid:3", {
        confidence: 85,
        status: "rejected",
        decidedAt: "2026-03-05T00:00:00Z",
      }),
    ],
    docs: [
      {
        id: "pmid:2",
        organizationIds: ["int.esc"],
        title: "2024 ESC Guidelines for the management of atrial fibrillation",
        pmid: "2",
        publicationDate: "2024-08-30",
        pubTypes: [],
        relevance: "guideline",
        kind: "full-guideline",
        publicationStatus: "final",
        classificationReasons: [],
        evidence: [],
        firstSeenAt: "2026-01-01T00:00:00Z",
        lastSeenAt: "2026-01-01T00:00:00Z",
      },
    ],
    families: [
      {
        id: "int.esc:af",
        organizationId: "int.esc",
        topic: "atrial fibrillation",
        aliases: [],
        trackingEnabled: true,
      },
    ],
    versions: [
      version("item:1/AF2020", {
        publicationDate: "2020",
        doi: "10.1/af2020",
        zoteroItemKey: "AF2020",
        zoteroLibraryId: 1,
      }),
      version("doc:pmid:2", { publicationDate: "2024-08-30", pmid: "2" }),
      version("doc:pmid:3", {
        publicationDate: "2023-01-01",
        pmid: "3",
        kind: "focused-update",
        updates: ["item:1/AF2020"],
      }),
      version("doc:pmid:1", {
        publicationDate: "2016",
        pmid: "1",
        title: "2016 ESC AF guidelines",
      }),
    ],
    organizations: ORGS,
    organizationCheck: (id) => checks[id],
    ...over,
  };
}

test("rows: status, family, organizations, sources and shown candidate", () => {
  const rows = buildRows(data());
  const af = rows.find((r) => r.tracked.itemKey === "AF2020")!;
  assert.equal(af.status, "review-required");
  assert.equal(af.family?.topic, "atrial fibrillation");
  assert.equal(af.pending, 1);
  assert.equal(af.shown?.doc?.pmid, "2", "pending candidate shown");
  assert.deepEqual(
    af.candidates.map((c) => c.candidate.status),
    ["pending", "rejected"],
  );
  const onk = rows.find((r) => r.tracked.itemKey === "ONK")!;
  assert.equal(onk.status, "not-checked");
  assert.deepEqual(onk.sources, ["link-only", "site"]);
});

test("filters: attention, single status, organization and folded search", () => {
  const rows = buildRows(data());
  const keys = (f: Parameters<typeof filterRows>[1]) =>
    filterRows(rows, f).map((r) => r.tracked.itemKey);
  assert.deepEqual(
    keys({ status: "attention", organizationId: "", query: "" }),
    ["AF2020"],
  );
  assert.deepEqual(keys({ status: "all", organizationId: "", query: "" }), [
    "AF2020",
    "CKD",
    "ONK",
    "HF2021",
  ]);
  assert.deepEqual(keys({ status: "unknown", organizationId: "", query: "" }), [
    "CKD",
  ]);
  assert.deepEqual(
    keys({ status: "all", organizationId: "int.esc", query: "" }),
    ["AF2020", "HF2021"],
  );
  // Turkish letters fold; candidate titles and family topics are searched.
  assert.deepEqual(
    keys({ status: "all", organizationId: "", query: "ONKOLOJİ" }),
    ["ONK"],
  );
  assert.deepEqual(
    keys({ status: "all", organizationId: "", query: "2024 management" }),
    ["AF2020"],
  );
  assert.deepEqual(keys({ status: "all", organizationId: "", query: "TTOD" }), [
    "ONK",
  ]);
});

test("counts per status and latest checks", () => {
  const c = countRows(buildRows(data()));
  assert.equal(c.tracked, 4);
  assert.equal(c.pending, 1);
  assert.equal(c.byStatus["review-required"], 1);
  assert.equal(c.byStatus["not-checked"], 1);
  assert.equal(c.byStatus.current, 1);
  assert.equal(c.lastCheck, "2026-03-03T00:00:00Z");
  assert.equal(c.lastSuccessfulCheck, "2026-03-02T00:00:00Z");
  const empty = countRows([]);
  assert.equal(empty.tracked, 0);
  assert.equal(empty.lastCheck, undefined);
});

test("organization options are ordered by use", () => {
  const opts = organizationOptions(buildRows(data()));
  assert.deepEqual(
    opts.map((o) => [o.organization.shortName, o.count]),
    [
      ["ESC", 2],
      ["KDIGO", 1],
      ["TKD", 1],
      ["TTOD", 1],
    ],
  );
});

test("source problems: failed, incomplete, link-only; healthy sources omitted", () => {
  const d = data();
  const p = sourceProblems(buildRows(d), d.organizationCheck);
  assert.deepEqual(
    p.map((x) => [x.shortName, x.kind, x.message]),
    [
      ["KDIGO", "failed", "PubMed: HTTP 503"],
      ["TKD", "incomplete", "one page could not be read"],
      ["TTOD", "link-only", undefined],
    ],
  );
  const never = sourceProblems(buildRows(d), () => undefined);
  assert.ok(never.some((x) => x.kind === "never-checked"));
});

test("version history: newest first, roles, decisions, partial and superseded", () => {
  const d = data({
    versions: [
      ...data().versions.map((v) =>
        v.id === "doc:pmid:2" ? { ...v, supersedes: ["item:1/AF2020"] } : v,
      ),
    ],
  });
  const af = buildRows(d).find((r) => r.tracked.itemKey === "AF2020")!;
  const h = versionHistory(af, d);
  assert.deepEqual(
    h.map((e) => [e.date?.slice(0, 4), e.role, e.superseded, e.partial]),
    [
      ["2024", "candidate-pending", false, false],
      ["2023", "candidate-rejected", false, true],
      ["2020", "this", true, false],
      ["2016", "known", false, false],
    ],
  );
  assert.deepEqual(h[2].zotero, { libraryId: 1, itemKey: "AF2020" });
});

test("version history merges a candidate that was later tracked", () => {
  const base = data();
  const d = data({
    tracked: [
      ...base.tracked,
      tracked("AF2024", "2024 ESC AF", {
        familyId: "int.esc:af",
        organizationIds: ["int.esc"],
      }),
    ],
    candidates: [
      cand("AF2020", "pmid:2", {
        status: "accepted",
        decidedAt: "2026-03-06T00:00:00Z",
        acceptedItemKey: "AF2024",
      }),
    ],
    versions: [
      ...base.versions,
      version("item:1/AF2024", {
        pmid: "2",
        publicationDate: "2024-08-30",
        zoteroItemKey: "AF2024",
        zoteroLibraryId: 1,
      }),
    ],
  });
  const af = buildRows(d).find((r) => r.tracked.itemKey === "AF2020")!;
  const h = versionHistory(af, d);
  const y2024 = h.filter((e) => e.date?.startsWith("2024"));
  assert.equal(y2024.length, 1, "one entry for the same document");
  assert.equal(y2024[0].role, "candidate-accepted");
  assert.deepEqual(y2024[0].zotero, { libraryId: 1, itemKey: "AF2024" });
  assert.equal(af.shown?.candidate.status, "accepted");
});

test("history without a family shows only the item itself", () => {
  const d = data();
  const hf = buildRows(d).find((r) => r.tracked.itemKey === "HF2021")!;
  assert.deepEqual(versionHistory(hf, d), []);
  const withOwn = data({
    versions: [...d.versions, version("item:1/HF2021", { familyId: "x" })],
  });
  const hf2 = buildRows(withOwn).find((r) => r.tracked.itemKey === "HF2021")!;
  assert.deepEqual(
    versionHistory(hf2, withOwn).map((e) => e.role),
    ["this"],
  );
});

test("evidence lines follow the §9 weights; links prefer PubMed, DOI, site", () => {
  const lines = evidenceLines(cand("AF2020", "pmid:2"));
  assert.equal(lines.length, 5);
  assert.equal(Math.round(lines.reduce((s, l) => s + l.weight, 0) * 100), 100);
  assert.deepEqual(evidenceLines(cand("X", "y", { features: undefined })), []);
  assert.equal(
    documentUrl({ pmid: "1", doi: "10.1/x" }),
    "https://pubmed.ncbi.nlm.nih.gov/1/",
  );
  assert.equal(documentUrl({ doi: "10.1/x" }), "https://doi.org/10.1/x");
  assert.equal(
    documentUrl({ url: "https://a.org/x.pdf" }),
    "https://a.org/x.pdf",
  );
  const rows = buildRows(data());
  const af = rows.find((r) => r.tracked.itemKey === "AF2020")!;
  assert.equal(officialUrl(af), "https://doi.org/10.1/af2020");
  const hf = rows.find((r) => r.tracked.itemKey === "HF2021")!;
  assert.equal(officialUrl(hf), "https://www.escardio.org/");
});
