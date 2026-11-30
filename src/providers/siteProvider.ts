/**
 * Website discovery: read an organization's public listing pages and collect
 * links to guideline documents. robots.txt is honoured for every page that
 * is fetched, and PDFs are offered for download only when robots.txt allows
 * their path. Nothing behind a login or paywall is requested.
 */
import type { SiteDiscovery } from "../catalog/types.ts";
import type { CancelSignal, HttpClient } from "../net/http.ts";
import { HttpError } from "../net/http.ts";
import {
  cleanDocUrl,
  extractLinks,
  guessYear,
  isPdfUrl,
  chooseTitle,
  isDescriptive,
  normalizeDocUrl,
  pageHeading,
  tidyCase,
  parseRobots,
  robotsAllows,
} from "./siteLinks.ts";
import type { PageLink, RobotsRule } from "./siteLinks.ts";

export interface SiteDocument {
  /** Document link as found (minus tracking parameters). */
  url: string;
  title: string;
  year?: string;
  /** Set when the link is a PDF and robots.txt allows fetching it. */
  pdfUrl?: string;
  /** Page the link was found on. */
  sourcePage: string;
}

export interface SiteResult {
  documents: SiteDocument[];
  /** False when a listing or detail page could not be read. */
  complete: boolean;
  warnings: string[];
}

export class RobotsDisallowedError extends Error {
  constructor(url: string) {
    super(`robots.txt does not allow ${url}`);
    this.name = "RobotsDisallowedError";
  }
}

export const MAX_FOLLOWED_PAGES = 25;

export class SiteClient {
  private readonly http: HttpClient;
  private readonly robots = new Map<string, Promise<RobotsRule[]>>();

  constructor(http: HttpClient) {
    this.http = http;
  }

  /** robots.txt rules of an origin; a missing file (4xx) allows everything. */
  private rulesFor(url: string, signal?: CancelSignal): Promise<RobotsRule[]> {
    const origin = new URL(url).origin;
    let p = this.robots.get(origin);
    if (!p) {
      p = this.http
        .fetchText(
          { method: "GET", url: `${origin}/robots.txt` },
          { signal, acceptStatuses: [400, 401, 403, 404, 410] },
        )
        .then(({ status, text }) => (status >= 400 ? [] : parseRobots(text)));
      // A failed lookup must not be cached as "allowed".
      p.catch(() => this.robots.delete(origin));
      this.robots.set(origin, p);
    }
    return p;
  }

  async allowed(url: string, signal?: CancelSignal): Promise<boolean> {
    return robotsAllows(await this.rulesFor(url, signal), url);
  }

  private async page(url: string, signal?: CancelSignal): Promise<string> {
    if (!(await this.allowed(url, signal)))
      throw new RobotsDisallowedError(url);
    const { text } = await this.http.fetchText(
      { method: "GET", url },
      { signal },
    );
    return text;
  }

  async discover(
    cfg: SiteDiscovery,
    signal?: CancelSignal,
  ): Promise<SiteResult> {
    const linkRe = new RegExp(cfg.linkPattern, "i");
    const followRe = cfg.followPattern
      ? new RegExp(cfg.followPattern, "i")
      : undefined;
    const warnings: string[] = [];
    let complete = true;
    let pagesRead = 0;
    const found = new Map<
      string,
      { link: PageLink; source: string; fallback?: string }
    >();
    const collect = (links: PageLink[], source: string, fallback?: string) => {
      for (const link of links) {
        if (!linkRe.test(link.url)) continue;
        const key = normalizeDocUrl(link.url);
        const prev = found.get(key);
        // Keep the link with the best title: own text over fallback over
        // file name, then the longer one.
        const a = chooseTitle(link, fallback);
        const b = prev && chooseTitle(prev.link, prev.fallback);
        // A site may link one file from several pages; prefer the title
        // whose year agrees with the file name.
        const fileYear = guessYear("", link.url);
        const fits = (t: string) =>
          fileYear !== undefined && guessYear(t, "") === fileYear ? 1 : 0;
        if (
          !b ||
          a.quality > b.quality ||
          (a.quality === b.quality &&
            (fits(a.title) > fits(b.title) ||
              (fits(a.title) === fits(b.title) &&
                a.title.length > b.title.length)))
        )
          found.set(key, { link, source, fallback });
      }
    };

    const follow: Array<{ url: string; text: string }> = [];
    const listKeys = new Set(cfg.listUrls.map(normalizeDocUrl));
    for (const listUrl of cfg.listUrls) {
      if (signal?.cancelled) throw new HttpError("cancelled", "Cancelled");
      let html: string;
      try {
        html = await this.page(listUrl, signal);
      } catch (e) {
        if (e instanceof HttpError && e.kind === "cancelled") throw e;
        complete = false;
        warnings.push(
          `${listUrl}: ${e instanceof Error ? e.message : String(e)}`,
        );
        continue;
      }
      pagesRead++;
      const links = extractLinks(html, listUrl);
      collect(links, listUrl);
      if (followRe)
        for (const l of links) {
          if (!followRe.test(l.url) || linkRe.test(l.url)) continue;
          const key = normalizeDocUrl(l.url);
          if (listKeys.has(key)) continue;
          const text = [l.text, l.titleAttr].find(isDescriptive) ?? "";
          const prev = follow.find((f) => normalizeDocUrl(f.url) === key);
          if (!prev) follow.push({ url: l.url, text });
          else if (text.length > prev.text.length) prev.text = text;
        }
    }

    if (follow.length > MAX_FOLLOWED_PAGES) {
      complete = false;
      warnings.push(
        `${follow.length} detail pages; only the first ${MAX_FOLLOWED_PAGES} were read`,
      );
    }
    for (const f of follow.slice(0, MAX_FOLLOWED_PAGES)) {
      if (signal?.cancelled) throw new HttpError("cancelled", "Cancelled");
      try {
        const html = await this.page(f.url, signal);
        pagesRead++;
        // Listing links like "Detay" say nothing: use the page's heading.
        const heading = pageHeading(html);
        const fallback =
          f.text || (isDescriptive(heading) ? heading : undefined);
        collect(extractLinks(html, f.url), f.url, fallback);
      } catch (e) {
        if (e instanceof HttpError && e.kind === "cancelled") throw e;
        complete = false;
        warnings.push(
          `${f.url}: ${e instanceof Error ? e.message : String(e)}`,
        );
      }
    }

    if (pagesRead === 0)
      throw new Error(warnings[0] ?? "No listing page could be read");

    const excludeRe = cfg.excludeTitle
      ? new RegExp(cfg.excludeTitle, "i")
      : undefined;
    const documents: SiteDocument[] = [];
    for (const { link, source, fallback } of found.values()) {
      const title = tidyCase(chooseTitle(link, fallback).title);
      if (excludeRe?.test(title) || excludeRe?.test(link.url)) continue;
      const url = cleanDocUrl(link.url);
      const doc: SiteDocument = { url, title, sourcePage: source };
      const year = guessYear(title, url);
      if (year) doc.year = year;
      if (isPdfUrl(url)) {
        let ok: boolean;
        try {
          ok = await this.allowed(url, signal);
        } catch {
          ok = false;
        }
        if (ok) doc.pdfUrl = url;
      }
      documents.push(doc);
    }
    return { documents, complete, warnings };
  }
}
