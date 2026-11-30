/**
 * Developer tool: run the real discovery pipeline against live PubMed from
 * Node, with in-memory storage. Not part of the plugin or the unit tests.
 *
 *   node scripts/live-discovery.ts [orgId ...] [--crossref] [--samples=N]
 */
import { CATALOG } from "../src/catalog/catalogData.ts";
import { configuredOrganizations } from "../src/catalog/catalog.ts";
import { HttpClient, defaultHttpOptions } from "../src/net/http.ts";
import type { HttpTransport } from "../src/net/http.ts";
import { PubMedClient } from "../src/providers/pubmed.ts";
import { CrossrefClient } from "../src/providers/crossref.ts";
import { JsonStorage, storagePaths } from "../src/storage/jsonStorage.ts";
import { TrackingRepository } from "../src/storage/repository.ts";
import { DiscoveryService } from "../src/services/discoveryService.ts";
import { SiteClient } from "../src/providers/siteProvider.ts";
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

const args = process.argv.slice(2);
const wanted = args.filter((a) => !a.startsWith("--"));
const samples = Number(
  args.find((a) => a.startsWith("--samples="))?.split("=")[1] ?? 6,
);
const orgs = configuredOrganizations(CATALOG).filter(
  (o) => !wanted.length || wanted.includes(o.id),
);

const repo = new TrackingRepository(
  new JsonStorage(new MemoryFs(), storagePaths("/mem", join)),
);
await repo.init();
const service = new DiscoveryService({
  pubmed: new PubMedClient(
    new HttpClient(fetchTransport, defaultHttpOptions({ minIntervalMs: 400 })),
    { tool: "zotero-guideline-tracker" },
  ),
  crossref: args.includes("--crossref")
    ? new CrossrefClient(
        new HttpClient(
          fetchTransport,
          defaultHttpOptions({ minIntervalMs: 1000 }),
        ),
      )
    : undefined,
  site: new SiteClient(
    new HttpClient(fetchTransport, defaultHttpOptions({ minIntervalMs: 1500 })),
  ),
  repository: repo,
  log: (m, e) => console.error("!", m, e instanceof Error ? e.message : ""),
});

const summary = await service.run(orgs, { crossrefLimit: 5 });
const docs = repo.listDiscovered();
for (const r of summary.results) {
  const mine = docs.filter((d) => d.organizationIds.includes(r.organizationId));
  const g = mine.filter((d) => d.relevance === "guideline");
  const kinds: Record<string, number> = {};
  for (const d of g) kinds[d.kind] = (kinds[d.kind] ?? 0) + 1;
  console.log(
    `\n== ${r.organizationId} ok=${r.ok} complete=${r.complete} found=${r.found} guideline=${g.length} ${JSON.stringify(kinds)}${r.error ? " ERROR " + r.error : ""}`,
  );
  for (const w of r.warnings) console.log("   warn:", w);
  for (const d of g.filter((d) => d.kind !== "corrigendum").slice(0, samples))
    console.log(
      `   + [${d.kind}] ${d.publicationDate ?? "?"} ${d.title.slice(0, 110)}${d.url ? `\n       ${d.pdfUrl ? "PDF" : "link"} ${d.url.slice(0, 120)}` : ""}`,
    );
  for (const d of mine
    .filter((d) => d.relevance === "related")
    .slice(0, Math.ceil(samples / 2)))
    console.log(
      `   - ${d.title.slice(0, 110)}${args.includes("--reasons") ? `\n       {${d.pubTypes.join(",")}} ${d.classificationReasons.join("; ")}` : ""}`,
    );
}
console.log(
  `\nTotal documents ${docs.length}, guidelines ${docs.filter((d) => d.relevance === "guideline").length}; crossref checked ${summary.crossrefChecked}, failed ${summary.crossrefFailed}`,
);
