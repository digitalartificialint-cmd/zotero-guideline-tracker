/**
 * Network clients shared by catalog discovery, update checks and PDF
 * downloads, so that rate limits (NCBI 3/s or 10/s with a key, Crossref
 * 1/s, organization sites 1 per 1.5 s) hold across all of them.
 * Rebuilt when the API key / e-mail preference changes.
 */
import { HttpClient, defaultHttpOptions } from "../net/http.ts";
import { CrossrefClient } from "../providers/crossref.ts";
import { PmcOaClient } from "../providers/pmcOa.ts";
import { PubMedClient } from "../providers/pubmed.ts";
import { SiteClient } from "../providers/siteProvider.ts";
import { zoteroHttpTransport } from "../zotero/httpTransport.ts";
import { getPref } from "../platform/prefs.ts";

export interface Clients {
  pubmed: PubMedClient;
  crossref: CrossrefClient;
  site: SiteClient;
  pmc: PmcOaClient;
}

const TOOL = "zotero-guideline-tracker";
let cached: { key: string; clients: Clients } | undefined;

function prefString(key: "contactEmail" | "ncbiApiKey"): string | undefined {
  const v = getPref(key);
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

export function getClients(): Clients {
  const apiKey = prefString("ncbiApiKey");
  const email = prefString("contactEmail");
  const key = `${apiKey ? "k" : "-"}|${email ?? ""}`;
  if (cached?.key === key) return cached.clients;
  const ncbiHttp = new HttpClient(
    zoteroHttpTransport,
    defaultHttpOptions({ minIntervalMs: apiKey ? 120 : 400 }),
  );
  const crossrefHttp = new HttpClient(
    zoteroHttpTransport,
    defaultHttpOptions({ minIntervalMs: 1000 }),
  );
  const siteHttp = new HttpClient(
    zoteroHttpTransport,
    defaultHttpOptions({ minIntervalMs: 1500, maxRetries: 2 }),
  );
  const bucketHttp = new HttpClient(
    zoteroHttpTransport,
    defaultHttpOptions({ minIntervalMs: 300, maxRetries: 2 }),
  );
  const clients: Clients = {
    pubmed: new PubMedClient(ncbiHttp, { tool: TOOL, email, apiKey }),
    crossref: new CrossrefClient(crossrefHttp, { mailto: email }),
    site: new SiteClient(siteHttp),
    pmc: new PmcOaClient(ncbiHttp, bucketHttp, { tool: TOOL, email }),
  };
  cached = { key, clients };
  return clients;
}
