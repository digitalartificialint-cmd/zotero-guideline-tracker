/**
 * Pure helpers for site discovery: anchor extraction from static HTML,
 * robots.txt rules, URL normalisation and title/year heuristics. No network
 * and no Zotero access, so everything here is unit-tested in Node.
 */

export interface PageLink {
  /** Absolute URL. */
  url: string;
  /** Visible anchor text, whitespace-collapsed. */
  text: string;
  /** The anchor's title attribute, if any. */
  titleAttr: string;
}

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  hellip: "…",
  uuml: "ü",
  Uuml: "Ü",
  ouml: "ö",
  Ouml: "Ö",
  ccedil: "ç",
  Ccedil: "Ç",
  auml: "ä",
  Auml: "Ä",
  eacute: "é",
  Eacute: "É",
  acirc: "â",
  icirc: "î",
  ucirc: "û",
  scedil: "ş",
  Scedil: "Ş",
  gbreve: "ğ",
  Gbreve: "Ğ",
  inodot: "ı",
  Idot: "İ",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code =
        e[1] === "x" || e[1] === "X"
          ? parseInt(e.slice(2), 16)
          : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000
        ? String.fromCodePoint(code)
        : m;
    }
    return NAMED[e] ?? m;
  });
}

function attr(attrs: string, name: string): string | undefined {
  const m = new RegExp(
    `(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    "i",
  ).exec(attrs);
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
}

function clean(s: string): string {
  return decodeEntities(s.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Anchors of an HTML page with absolute http(s) URLs. Scripts, styles and
 * comments are removed first; javascript:, mailto: and fragment-only links
 * are skipped.
 */
export function extractLinks(html: string, baseUrl: string): PageLink[] {
  const body = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ");
  const out: PageLink[] = [];
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    const rawHref = attr(m[1], "href");
    if (!rawHref) continue;
    const href = decodeEntities(rawHref).trim();
    if (
      !href ||
      href.startsWith("#") ||
      /^(javascript|mailto|tel):/i.test(href)
    )
      continue;
    let url: string;
    try {
      url = new URL(href, baseUrl).href;
    } catch {
      continue;
    }
    if (!/^https?:\/\//i.test(url)) continue;
    out.push({
      url,
      text: clean(m[2]),
      titleAttr: clean(attr(m[1], "title") ?? ""),
    });
  }
  // Cards that open their document by script, e.g.
  // <div onclick="window.open('…/guide.pdf')"> … title … </div>
  const click =
    /<([a-z][a-z0-9]*)\b([^>]*\bonclick\s*=\s*(?:"[^"]*"|'[^']*')[^>]*)>([\s\S]*?)<\/\1\s*>/gi;
  while ((m = click.exec(body))) {
    const handler = decodeEntities(attr(m[2], "onclick") ?? "");
    const target =
      /(?:window\.open|location\.assign)\s*\(\s*(["'])([^"']+)\1/.exec(
        handler,
      )?.[2] ?? /location(?:\.href)?\s*=\s*(["'])([^"']+)\1/.exec(handler)?.[2];
    if (!target || /^(javascript|mailto|tel):/i.test(target)) continue;
    let url: string;
    try {
      url = new URL(target.trim(), baseUrl).href;
    } catch {
      continue;
    }
    if (!/^https?:\/\//i.test(url)) continue;
    out.push({
      url,
      text: clean(m[3]),
      titleAttr: clean(attr(m[2], "title") ?? ""),
    });
  }
  return out;
}

/** Main heading of a page (first <h1>, else <title>), for detail pages. */
export function pageHeading(html: string): string {
  const body = html.replace(/<script\b[\s\S]*?<\/script>/gi, " ");
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i.exec(body);
  const h = h1 ? clean(h1[1]) : "";
  if (h) return h;
  const t = /<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(body);
  return t ? clean(t[1]) : "";
}

const DROP_PARAMS = new Set([
  "menu",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
]);

/**
 * Stable identity of a document URL: https, lower-case host, no fragment,
 * no tracking/menu parameters, no trailing slash (except the root).
 */
export function normalizeDocUrl(url: string): string {
  const u = new URL(url);
  u.protocol = "https:";
  u.hash = "";
  for (const k of [...u.searchParams.keys()])
    if (DROP_PARAMS.has(k.toLowerCase())) u.searchParams.delete(k);
  let s = u.href;
  if (s.endsWith("/") && u.pathname !== "/") s = s.slice(0, -1);
  return s;
}

/** URL without the parameters normalizeDocUrl drops, keeping http(s). */
export function cleanDocUrl(url: string): string {
  const u = new URL(url);
  u.hash = "";
  for (const k of [...u.searchParams.keys()])
    if (DROP_PARAMS.has(k.toLowerCase())) u.searchParams.delete(k);
  return u.href;
}

export function isPdfUrl(url: string): boolean {
  try {
    return /\.pdf$/i.test(new URL(url).pathname);
  } catch {
    return false;
  }
}

/** "eriskin-bagisiklama-rehberi-2024.pdf" → "Eriskin bagisiklama rehberi 2024". */
export function titleFromUrl(url: string): string {
  let name: string;
  try {
    name = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
    name = decodeURIComponent(name);
  } catch {
    name = url;
  }
  const t = name
    .replace(/\.[a-z0-9]{2,4}$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b(WMSA?|WMV|final)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t ? t[0].toLocaleUpperCase("tr") + t.slice(1) : "";
}

const GENERIC_TEXT =
  /^(indir|download|pdf|tıklayınız|tiklayiniz|tıklayın|buraya tıklayın|click here|here|read more|devamı|devamini oku|incele|görüntüle|kaynak|detay|detaylar|ayrıntılar|devamı için tıklayınız|\[?\.\.\.\]?|\[…\])(\s*\([^)]*\))?$/i;

/** Usable as a title: not generic, not a URL, not a bare file/slug name. */
export function isDescriptive(text: string): boolean {
  const t = text.trim();
  return (
    t.length >= 8 &&
    !GENERIC_TEXT.test(t) &&
    !/^https?:\/\//i.test(t) &&
    !/^[\w.%-]+$/.test(t)
  );
}

const TR_LETTERS = /[İŞĞÜÖÇışğüöç]/;
const LATIN_END = /(US|ES|IS|UM|IA|AE)$/;

function lowerWord(w: string, turkish: boolean): string {
  const letters = w.replace(/[^\p{L}]/gu, "");
  // Acronyms (TEMD, ESC, KBH): short, at most one vowel.
  const vowels = (letters.match(/[AEIİOÖUÜ]/g) ?? []).length;
  if (
    letters.length >= 3 &&
    letters.length <= 5 &&
    vowels <= 1 &&
    !/^(VE|İLE|ILE|BİR|BIR|FOR|AND|ITS|THE|WITH|FROM|INTO|OVER|ALL)$/.test(
      letters,
    )
  )
    return w;
  // Latin/English words in a Turkish title: DIABETES, MELLITUS.
  if (!turkish || (!TR_LETTERS.test(w) && LATIN_END.test(letters)))
    return w.toLowerCase();
  return w.toLocaleLowerCase("tr");
}

/**
 * Titles written all in capitals ("TİROİD HASTALIKLARI TANI VE TEDAVİ
 * KILAVUZU") become sentence case; others are kept. Turkish rules apply
 * when the title has Turkish letters.
 */
export function tidyCase(title: string): string {
  const letters = title.replace(/[^\p{L}]/gu, "");
  if (letters.length < 8) return title;
  const upper = [...letters].filter(
    (c) => c === c.toLocaleUpperCase("tr") && c !== c.toLocaleLowerCase("tr"),
  ).length;
  if (upper / letters.length < 0.8) return title;
  const turkish =
    TR_LETTERS.test(title) ||
    /(^|[^\p{L}])(VE|ILE|TANI|TEDAVI\p{L}*|HASTALIK\p{L}*|KILAVUZ\p{L}*|REHBER\p{L}*)(?![\p{L}])/u.test(
      title,
    );
  const lower = title
    .split(/(\s+)/)
    .map((w) => (/\s/.test(w) ? w : lowerWord(w, turkish)))
    .join("");
  const i = lower.search(/\p{L}/u);
  return i < 0
    ? lower
    : lower.slice(0, i) +
        lower[i].toLocaleUpperCase(turkish ? "tr" : "en") +
        lower.slice(i + 1);
}

export interface TitleChoice {
  title: string;
  /** 2: the link's own text, 1: caller's fallback, 0: file name. */
  quality: number;
}

/** Best human title for a link: anchor text, title attribute, fallback, file name. */
export function chooseTitle(link: PageLink, fallback?: string): TitleChoice {
  for (const c of [link.text, link.titleAttr]) {
    const t = c.replace(/^download\s+/i, "").trim();
    if (isDescriptive(t)) return { title: t, quality: 2 };
  }
  if (fallback && isDescriptive(fallback))
    return { title: fallback.trim(), quality: 1 };
  return { title: titleFromUrl(link.url) || link.url, quality: 0 };
}

export function linkTitle(link: PageLink, fallback?: string): string {
  return chooseTitle(link, fallback).title;
}

/**
 * Publication year: a 4-digit year in the title, else in the file name
 * (not in upload folders such as /wp-content/uploads/2024/05/).
 */
export function guessYear(title: string, url: string): string | undefined {
  const pick = (s: string) => {
    const years = [...s.matchAll(/(?<!\d)(19[89]\d|20\d\d)(?!\d)/g)].map(
      (m) => m[1],
    );
    return years.length ? years.sort().pop() : undefined;
  };
  const fromTitle = pick(title);
  if (fromTitle) return fromTitle;
  let file: string;
  try {
    file = decodeURIComponent(
      new URL(url).pathname.split("/").filter(Boolean).pop() ?? "",
    );
  } catch {
    file = "";
  }
  // Date stamps like 202002171723028 or 160125 are not years.
  return pick(file.replace(/\d{6,}/g, " "));
}

// ---- robots.txt ----

export interface RobotsRule {
  allow: boolean;
  path: string;
}

/**
 * Rules for our crawler: the group naming "zotero" if any, else the "*"
 * group. Unknown lines are ignored.
 */
export function parseRobots(text: string): RobotsRule[] {
  type Group = { agents: string[]; rules: RobotsRule[] };
  const groups: Group[] = [];
  let cur: Group | undefined;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) {
        cur = { agents: [], rules: [] };
        groups.push(cur);
      }
      cur.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if (key === "allow" || key === "disallow") {
      if (key === "disallow" && value === "") continue;
      cur.rules.push({ allow: key === "allow", path: value });
    }
  }
  const mine = groups.filter((g) => g.agents.some((a) => a.includes("zotero")));
  const chosen = mine.length
    ? mine
    : groups.filter((g) => g.agents.includes("*"));
  return chosen.flatMap((g) => g.rules);
}

function ruleRegex(path: string): RegExp {
  const anchored = path.endsWith("$");
  const body = (anchored ? path.slice(0, -1) : path)
    .split("*")
    .map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

function decodePath(p: string): string {
  try {
    return decodeURIComponent(p);
  } catch {
    return p;
  }
}

/** Longest matching rule wins; Allow wins a tie (RFC 9309). */
export function robotsAllows(rules: RobotsRule[], url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  const target = decodePath(u.pathname + u.search);
  let best: RobotsRule | undefined;
  for (const r of rules) {
    if (!ruleRegex(decodePath(r.path)).test(target)) continue;
    if (
      !best ||
      r.path.length > best.path.length ||
      (r.path.length === best.path.length && r.allow)
    )
      best = r;
  }
  return best ? best.allow : true;
}
