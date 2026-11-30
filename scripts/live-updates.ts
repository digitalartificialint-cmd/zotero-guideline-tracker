/**
 * Developer tool: refresh the catalog for some organizations from live
 * sources, pretend that their older full guidelines are tracked, and print
 * the update candidates and PMC Open Access PDF availability.
 *
 *   node scripts/live-updates.ts int.esc int.kdigo [--pmc]
 */
import { CATALOG } from "../src/catalog/catalogData.ts";
import { HttpClient, defaultHttpOptions } from "../src/net/http.ts";
import type { HttpTransport } from "../src/net/http.ts";
import { PubMedClient } from "../src/providers/pubmed.ts";
import { SiteClient } from "../src/providers/siteProvider.ts";
import { PmcOaClient } from "../src/providers/pmcOa.ts";
import { JsonStorage, storagePaths } from "../src/storage/jsonStorage.ts";
import { TrackingRepository } from "../src/storage/repository.ts";
import { DiscoveryService } from "../src/services/discoveryService.ts";
import { UpdateService } from "../src/services/updateService.ts";
import { MemoryFs, join } from "../tests/unit/memoryFs.ts";

const fetchTransport: HttpTransport = {
  async request(req) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), req.timeoutMs);
    try {
      const res = await fetch(req.url, {
        method: req.method,
        body: req.body,
        headers: {
          "User-Agent": "zotero-guideline-tracker-dev",
          ...req.headers,
        },
        signal: ctrl.signal,
      });
      return {
        status: res.status,
        text: await res.text(),
        header: (n) => res.headers.get(n),
      };
    } finally {
      clearTimeout(t);
    }
  },
};
const http = (ms: number) =>
  new HttpClient(fetchTransport, defaultHttpOptions({ minIntervalMs: ms }));

const args = process.argv.slice(2);
const ids = args.filter((a) => !a.startsWith("--"));
const orgs = CATALOG.organizations.filter((o) => ids.includes(o.id));
const repo = new TrackingRepository(
  new JsonStorage(new MemoryFs(), storagePaths("/mem", join)),
);
await repo.init();
const discovery = new DiscoveryService({
  pubmed: new PubMedClient(http(400), { tool: "zotero-guideline-tracker" }),
  site: new SiteClient(http(1500)),
  repository: repo,
});
await discovery.run(orgs, {});
const docs = repo.listDiscovered();
const dumpAt = args.find((a) => a.startsWith("--dump="));
if (dumpAt) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync(dumpAt.slice(7), JSON.stringify(docs));
}

// Track the three oldest full guidelines of each organization (2015–2021).
let n = 0;
for (const o of orgs) {
  const old = docs
    .filter(
      (d) =>
        d.organizationIds.includes(o.id) &&
        d.relevance === "guideline" &&
        d.kind === "full-guideline" &&
        (d.publicationDate ?? "") >= "2015" &&
        (d.publicationDate ?? "") < "2022",
    )
    .sort((a, b) =>
      (a.publicationDate ?? "").localeCompare(b.publicationDate ?? ""),
    )
    .slice(0, 4);
  for (const d of old)
    await repo.addTracked({
      libraryId: 1,
      itemKey: `K${String(n++).padStart(7, "0")}`,
      title: d.title,
      doi: d.doi,
      pmid: d.pmid,
      url: d.url,
      date: d.publicationDate,
      trackedAt: new Date().toISOString(),
    });
}
const svc = new UpdateService({ repository: repo, catalog: CATALOG });
const s = await svc.check(repo.listTracked(), { refreshCatalog: false });
const cands = repo.listCandidates();
for (const r of s.items) {
  console.log(`\n[${r.status}] ${r.title.slice(0, 110)}`);
  for (const c of cands.filter((c) => c.itemKey === r.itemKey).slice(0, 4)) {
    const d = docs.find((x) => x.id === c.documentId)!;
    console.log(
      `   ${c.confidence} ${c.kind}/${c.relation} ${d.publicationDate ?? "?"} ${d.title.slice(0, 95)}`,
    );
  }
}

if (args.includes("--pmc")) {
  const pmc = new PmcOaClient(http(400), http(300), {
    tool: "zotero-guideline-tracker",
  });
  const sample = docs
    .filter((d) => d.relevance === "guideline" && d.pmid)
    .slice(0, 25);
  let found = 0;
  for (const d of sample) {
    const url = await pmc.findPdfUrl({ pmid: d.pmid });
    if (url) found++;
    console.log(
      `${url ? "PDF " : "--- "} ${d.pmid} ${d.title.slice(0, 70)}${url ? "\n      " + url : ""}`,
    );
  }
  console.log(`PMC OA PDFs: ${found}/${sample.length}`);
}
