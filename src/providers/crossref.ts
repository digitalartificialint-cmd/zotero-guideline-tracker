/**
 * Crossref REST client (single-work lookup). Used only to enrich documents
 * found elsewhere: work type and update relations (corrections,
 * retractions) when the publisher deposited them. Missing relations are
 * normal and prove nothing.
 * https://www.crossref.org/documentation/retrieve-metadata/rest-api/
 */
import type { CancelSignal, HttpClient } from "../net/http.ts";
import { HttpError } from "../net/http.ts";
import { normalizeDOI } from "../core/normalizer.ts";
import type { CrossrefRelationRef } from "../core/models.ts";

export const CROSSREF_BASE = "https://api.crossref.org/works/";

export interface CrossrefWorkInfo {
  doi: string;
  type?: string;
  title?: string;
  containerTitle?: string;
  publisher?: string;
  published?: string;
  updateTo: CrossrefRelationRef[];
  updatedBy: CrossrefRelationRef[];
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function firstString(v: unknown): string | undefined {
  if (Array.isArray(v) && typeof v[0] === "string" && v[0]) return v[0];
  return undefined;
}

function dateParts(v: unknown): string | undefined {
  if (!isObj(v) || !Array.isArray(v["date-parts"])) return undefined;
  const parts = v["date-parts"][0];
  if (!Array.isArray(parts) || typeof parts[0] !== "number") return undefined;
  const [y, m, d] = parts as number[];
  const pad = (n: number) => String(n).padStart(2, "0");
  if (d) return `${y}-${pad(m)}-${pad(d)}`;
  if (m) return `${y}-${pad(m)}`;
  return String(y);
}

function relations(v: unknown): CrossrefRelationRef[] {
  if (!Array.isArray(v)) return [];
  const out: CrossrefRelationRef[] = [];
  for (const r of v) {
    if (!isObj(r)) continue;
    const doi = normalizeDOI(r.DOI);
    if (doi)
      out.push({ doi, type: typeof r.type === "string" ? r.type : "unknown" });
  }
  return out;
}

export function parseCrossrefWork(text: string): CrossrefWorkInfo {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new HttpError("parse", "Crossref: invalid JSON");
  }
  const m = isObj(json) ? json.message : undefined;
  if (!isObj(m)) throw new HttpError("parse", "Crossref: missing message");
  const doi = normalizeDOI(m.DOI);
  if (!doi) throw new HttpError("parse", "Crossref: missing DOI");
  const info: CrossrefWorkInfo = {
    doi,
    updateTo: relations(m["update-to"]),
    updatedBy: relations(m["updated-by"]),
  };
  if (typeof m.type === "string") info.type = m.type;
  const title = firstString(m.title);
  if (title) info.title = title;
  const container = firstString(m["container-title"]);
  if (container) info.containerTitle = container;
  if (typeof m.publisher === "string") info.publisher = m.publisher;
  const published = dateParts(m.published) ?? dateParts(m.issued);
  if (published) info.published = published;
  return info;
}

export class CrossrefClient {
  private readonly http: HttpClient;
  private readonly mailto?: string;

  constructor(http: HttpClient, opts: { mailto?: string } = {}) {
    this.http = http;
    this.mailto = opts.mailto;
  }

  /** Returns undefined when Crossref does not know the DOI (404). */
  async getWork(
    doi: string,
    signal?: CancelSignal,
  ): Promise<CrossrefWorkInfo | undefined> {
    const norm = normalizeDOI(doi);
    if (!norm) throw new Error(`Invalid DOI: ${doi}`);
    let url = CROSSREF_BASE + encodeURIComponent(norm);
    if (this.mailto) url += `?mailto=${encodeURIComponent(this.mailto)}`;
    const { status, text } = await this.http.fetchText(
      { method: "GET", url },
      { signal, acceptStatuses: [404] },
    );
    if (status === 404) return undefined;
    return parseCrossrefWork(text);
  }
}
