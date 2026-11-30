/**
 * Full-text PDFs from the PMC Open Access data set that the U.S. National
 * Library of Medicine publishes for reuse (AWS Open Data bucket
 * `pmc-oa-opendata`). Only articles in that bucket are used, i.e. open
 * access articles and author manuscripts that PMC distributes for reuse;
 * retracted articles are skipped. No paywall is touched.
 *
 * 1. PMC ID converter: PMID or DOI → PMCID
 * 2. Bucket listing: latest version folder `PMC<id>.<version>/`
 * 3. Version metadata JSON: open-access flag, retraction flag, PDF key
 */
import type { CancelSignal, HttpClient } from "../net/http.ts";

export const PMC_IDCONV =
  "https://pmc.ncbi.nlm.nih.gov/tools/idconv/api/v1/articles/";
export const PMC_BUCKET = "https://pmc-oa-opendata.s3.amazonaws.com/";

/** PMCID from an ID-converter JSON response, or undefined. */
export function parseIdConv(text: string): string | undefined {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return undefined;
  }
  const records = (data as { records?: unknown }).records;
  if (!Array.isArray(records)) return undefined;
  for (const r of records) {
    const pmcid = (r as { pmcid?: unknown }).pmcid;
    if (typeof pmcid === "string" && /^PMC\d+$/.test(pmcid)) return pmcid;
  }
  return undefined;
}

/** Highest version folder (e.g. "PMC123.2") from an S3 ListObjectsV2 XML. */
export function parseLatestVersion(
  xml: string,
  pmcid: string,
): string | undefined {
  let best: { name: string; v: number } | undefined;
  const re = new RegExp(`<Key>(${pmcid}\\.(\\d+))/[^<]*</Key>`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const v = Number(m[2]);
    if (!best || v > best.v) best = { name: m[1], v };
  }
  return best?.name;
}

export interface PmcArticleInfo {
  pmcid: string;
  openAccess: boolean;
  manuscript: boolean;
  retracted: boolean;
  license?: string;
  /** https URL of the PDF in the bucket. */
  pdfUrl?: string;
}

/** Version metadata JSON → article info; s3:// URLs become https URLs. */
export function parseArticleJson(text: string): PmcArticleInfo | undefined {
  let d: Record<string, unknown>;
  try {
    d = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof d.pmcid !== "string") return undefined;
  const info: PmcArticleInfo = {
    pmcid: d.pmcid,
    openAccess: d.is_pmc_openaccess === true,
    manuscript: d.is_manuscript === true,
    retracted: d.is_retracted === true,
  };
  if (typeof d.license_code === "string") info.license = d.license_code;
  if (typeof d.pdf_url === "string") {
    const m = /^s3:\/\/pmc-oa-opendata\/([^?]+)/.exec(d.pdf_url);
    if (m) info.pdfUrl = PMC_BUCKET + m[1];
  }
  return info;
}

export class PmcOaClient {
  private readonly ncbi: HttpClient;
  private readonly bucket: HttpClient;
  private readonly tool: string;
  private readonly email?: string;

  constructor(
    ncbi: HttpClient,
    bucket: HttpClient,
    opts: { tool: string; email?: string },
  ) {
    this.ncbi = ncbi;
    this.bucket = bucket;
    this.tool = opts.tool;
    this.email = opts.email;
  }

  async pmcid(
    id: { pmid?: string; doi?: string },
    signal?: CancelSignal,
  ): Promise<string | undefined> {
    const value = id.pmid ?? id.doi;
    if (!value) return undefined;
    const p = new URLSearchParams({
      ids: value,
      idtype: id.pmid ? "pmid" : "doi",
      format: "json",
      tool: this.tool,
    });
    if (this.email) p.set("email", this.email);
    const { status, text } = await this.ncbi.fetchText(
      { method: "GET", url: `${PMC_IDCONV}?${p}` },
      { signal, acceptStatuses: [400, 404] },
    );
    return status === 200 ? parseIdConv(text) : undefined;
  }

  async article(
    pmcid: string,
    signal?: CancelSignal,
  ): Promise<PmcArticleInfo | undefined> {
    const list = await this.bucket.fetchText(
      {
        method: "GET",
        url: `${PMC_BUCKET}?list-type=2&max-keys=100&prefix=${encodeURIComponent(pmcid + ".")}`,
      },
      { signal },
    );
    const folder = parseLatestVersion(list.text, pmcid);
    if (!folder) return undefined;
    const meta = await this.bucket.fetchText(
      { method: "GET", url: `${PMC_BUCKET}${folder}/${folder}.json` },
      { signal, acceptStatuses: [403, 404] },
    );
    return meta.status === 200 ? parseArticleJson(meta.text) : undefined;
  }

  /** Public PDF URL for an article, or undefined if PMC has none to share. */
  async findPdfUrl(
    id: { pmid?: string; doi?: string },
    signal?: CancelSignal,
  ): Promise<string | undefined> {
    const pmcid = await this.pmcid(id, signal);
    if (!pmcid) return undefined;
    const info = await this.article(pmcid, signal);
    if (!info || info.retracted || !info.pdfUrl) return undefined;
    return info.pdfUrl;
  }
}
