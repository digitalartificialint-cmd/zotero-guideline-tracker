/**
 * PubMed E-utilities client (ESearch + ESummary, JSON).
 * Requests are POSTed so an optional API key never appears in a URL
 * (Zotero's debug output logs request URLs).
 * Usage policy: https://www.ncbi.nlm.nih.gov/books/NBK25497/
 */
import type { CancelSignal, HttpClient } from "../net/http.ts";
import { HttpError } from "../net/http.ts";
import { normalizeDOI, normalizePMID } from "../core/normalizer.ts";

export const EUTILS_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";
export const ESUMMARY_BATCH = 200;

export interface PubMedConfig {
  tool: string;
  email?: string;
  apiKey?: string;
}

export interface PubMedSearchResult {
  count: number;
  ids: string[];
}

export interface PubMedSummary {
  pmid: string;
  title: string;
  doi?: string;
  journal?: string;
  publicationDate?: string;
  pubTypes: string[];
  collectiveAuthors: string[];
  /** NCBI Bookshelf accession (NBK…) of a book record, such as a NICE guideline. */
  bookAccession?: string;
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function parseESearch(text: string): PubMedSearchResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new HttpError("parse", "ESearch: invalid JSON");
  }
  const r = isObj(json) ? json.esearchresult : undefined;
  if (!isObj(r)) throw new HttpError("parse", "ESearch: missing esearchresult");
  if (typeof r.ERROR === "string")
    throw new HttpError("parse", `ESearch error: ${r.ERROR}`);
  const count = Number(r.count);
  if (!Number.isFinite(count) || !Array.isArray(r.idlist))
    throw new HttpError("parse", "ESearch: missing count/idlist");
  const ids = r.idlist
    .map((x) => normalizePMID(String(x)))
    .filter((x): x is string => !!x);
  return { count, ids };
}

/** "2024/10/07 00:00" → "2024-10-07"; falls back to the year of pubdate. */
export function parsePubMedDate(
  sortpubdate: unknown,
  pubdate: unknown,
): string | undefined {
  if (typeof sortpubdate === "string") {
    const m = /^(\d{4})\/(\d{2})\/(\d{2})/.exec(sortpubdate);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  }
  if (typeof pubdate === "string") {
    const m = /^(\d{4})/.exec(pubdate);
    if (m) return m[1];
  }
  return undefined;
}

function cleanTitle(t: string): string {
  return t
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseESummary(text: string): PubMedSummary[] {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new HttpError("parse", "ESummary: invalid JSON");
  }
  const result = isObj(json) ? json.result : undefined;
  if (!isObj(result) || !Array.isArray(result.uids))
    throw new HttpError("parse", "ESummary: missing result.uids");
  const out: PubMedSummary[] = [];
  for (const uid of result.uids) {
    const rec = result[String(uid)];
    if (!isObj(rec) || typeof rec.error === "string") continue;
    const pmid = normalizePMID(String(rec.uid ?? uid));
    // Book records (NCBI Bookshelf) have an empty title and a booktitle.
    const rawTitle =
      typeof rec.title === "string" && rec.title.trim()
        ? rec.title
        : typeof rec.booktitle === "string"
          ? rec.booktitle
          : "";
    const title = cleanTitle(rawTitle);
    if (!pmid || !title) continue;
    const ids = Array.isArray(rec.articleids) ? rec.articleids : [];
    const doiEntry = ids.find(
      (a) => isObj(a) && a.idtype === "doi" && typeof a.value === "string",
    ) as { value: string } | undefined;
    const pubTypes = Array.isArray(rec.pubtype)
      ? rec.pubtype.filter((x): x is string => typeof x === "string")
      : [];
    const authors = Array.isArray(rec.authors) ? rec.authors : [];
    const collectiveAuthors = authors
      .filter((a) => isObj(a) && a.authtype === "CollectiveName")
      .map((a) => String((a as Record<string, unknown>).name));
    const summary: PubMedSummary = { pmid, title, pubTypes, collectiveAuthors };
    const doi = normalizeDOI(doiEntry?.value);
    if (doi) summary.doi = doi;
    const book = ids.find(
      (a) =>
        isObj(a) &&
        a.idtype === "bookaccession" &&
        typeof a.value === "string" &&
        /^NBK\d+$/.test(a.value),
    ) as { value: string } | undefined;
    if (book) summary.bookAccession = book.value;
    const journal =
      typeof rec.fulljournalname === "string" && rec.fulljournalname
        ? rec.fulljournalname
        : typeof rec.source === "string" && rec.source
          ? rec.source
          : typeof rec.publishername === "string" && rec.publishername
            ? rec.publishername
            : undefined;
    if (journal) summary.journal = journal;
    const date = parsePubMedDate(rec.sortpubdate, rec.pubdate);
    if (date) summary.publicationDate = date;
    out.push(summary);
  }
  return out;
}

export class PubMedClient {
  private readonly http: HttpClient;
  private readonly config: PubMedConfig;

  constructor(http: HttpClient, config: PubMedConfig) {
    this.http = http;
    this.config = config;
  }

  private body(params: Record<string, string>): string {
    const p = new URLSearchParams({ ...params, tool: this.config.tool });
    if (this.config.email) p.set("email", this.config.email);
    if (this.config.apiKey) p.set("api_key", this.config.apiKey);
    return p.toString();
  }

  private post(
    endpoint: string,
    params: Record<string, string>,
    signal?: CancelSignal,
  ) {
    return this.http.fetchText(
      {
        method: "POST",
        url: EUTILS_BASE + endpoint,
        body: this.body(params),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      },
      { signal },
    );
  }

  async search(
    term: string,
    opts: { retmax: number; signal?: CancelSignal },
  ): Promise<PubMedSearchResult> {
    const { text } = await this.post(
      "esearch.fcgi",
      {
        db: "pubmed",
        term,
        retmode: "json",
        retmax: String(opts.retmax),
        sort: "pub_date",
      },
      opts.signal,
    );
    return parseESearch(text);
  }

  async summaries(
    ids: string[],
    signal?: CancelSignal,
  ): Promise<PubMedSummary[]> {
    const out: PubMedSummary[] = [];
    for (let i = 0; i < ids.length; i += ESUMMARY_BATCH) {
      const batch = ids.slice(i, i + ESUMMARY_BATCH);
      const { text } = await this.post(
        "esummary.fcgi",
        { db: "pubmed", id: batch.join(","), retmode: "json" },
        signal,
      );
      out.push(...parseESummary(text));
    }
    return out;
  }
}
