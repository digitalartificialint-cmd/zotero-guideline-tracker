import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  chooseTitle,
  decodeEntities,
  extractLinks,
  guessYear,
  normalizeDocUrl,
  parseRobots,
  robotsAllows,
  tidyCase,
  titleFromUrl,
} from "../../src/providers/siteLinks.ts";
import {
  SiteClient,
  MAX_FOLLOWED_PAGES,
} from "../../src/providers/siteProvider.ts";
import { HttpClient, defaultHttpOptions } from "../../src/net/http.ts";
import type { HttpRequest, HttpTransport } from "../../src/net/http.ts";
import { CATALOG } from "../../src/catalog/catalogData.ts";
import { classifySiteDocument } from "../../src/core/classifier.ts";

const fx = (name: string) =>
  readFileSync(new URL(`../fixtures/site/${name}`, import.meta.url), "utf8");

/** Serves fixed bodies by URL; anything else is a 404. Records requests. */
function siteTransport(pages: Record<string, string | number>) {
  const requests: string[] = [];
  const transport: HttpTransport = {
    async request(req: HttpRequest) {
      requests.push(req.url);
      const body = pages[req.url];
      if (typeof body === "number")
        return { status: body, text: "", header: () => null };
      if (body === undefined)
        return { status: 404, text: "not found", header: () => null };
      return { status: 200, text: body, header: () => null };
    },
  };
  const http = new HttpClient(
    transport,
    defaultHttpOptions({
      minIntervalMs: 0,
      baseBackoffMs: 0,
      sleep: async () => {},
    }),
  );
  return { client: new SiteClient(http), requests };
}

const org = (id: string) => CATALOG.organizations.find((o) => o.id === id)!;

// ---- pure helpers ----

test("decodeEntities handles numeric, hex and Turkish named entities", () => {
  assert.equal(
    decodeEntities(
      "T&#252;rk &amp; &#x130;zmir &uuml;&ccedil; &#8211; &bogus;",
    ),
    "Türk & İzmir üç – &bogus;",
  );
});

test("extractLinks resolves relative URLs and skips scripts, comments and non-http links", () => {
  const html = `
    <script>document.write('<a href="/in-script.pdf">x</a>')</script>
    <!-- <a href="/commented.pdf">c</a> -->
    <a href="files/a.pdf" title="T&#252;rk">  Rehber <b>2024</b> </a>
    <a href='/b.pdf'>B</a>
    <a href=c.pdf>C</a>
    <a href="#top">top</a><a href="mailto:x@y.z">m</a><a href="javascript:void(0)">j</a>
    <a name="anchor-without-href">n</a>`;
  const links = extractLinks(html, "https://ex.org/dir/page.asp");
  assert.deepEqual(
    links.map((l) => l.url),
    [
      "https://ex.org/dir/files/a.pdf",
      "https://ex.org/b.pdf",
      "https://ex.org/dir/c.pdf",
    ],
  );
  assert.equal(links[0].text, "Rehber 2024");
  assert.equal(links[0].titleAttr, "Türk");
});

test("normalizeDocUrl: https, lower-case host, no fragment, no menu/utm parameters", () => {
  assert.equal(
    normalizeDocUrl("http://FILE.tkd.org.tr/kilavuzlar/K.pdf?menu=190#p2"),
    "https://file.tkd.org.tr/kilavuzlar/K.pdf",
  );
  assert.equal(
    normalizeDocUrl(
      "https://www.archivestsc.com/jvi.aspx?un=TKDA-1&volume=54&utm_source=x",
    ),
    "https://www.archivestsc.com/jvi.aspx?un=TKDA-1&volume=54",
  );
  assert.equal(normalizeDocUrl("https://a.org/page/"), "https://a.org/page");
});

test("titles: anchor text first, generic/slug text rejected, file name last", () => {
  const link = (text: string, titleAttr = "") => ({
    url: "https://x.org/files/eriskin-bagisiklama-rehberi-2024.pdf",
    text,
    titleAttr,
  });
  assert.deepEqual(chooseTitle(link("Download 2027 GOLD Report")), {
    title: "2027 GOLD Report",
    quality: 2,
  });
  assert.equal(
    chooseTitle(link("İndir", "Erişkin Bağışıklama Rehberi")).title,
    "Erişkin Bağışıklama Rehberi",
  );
  assert.deepEqual(
    chooseTitle(
      link("turkiye-hepatit-b-tani-ve-tedavi-kilavuzu"),
      "Türkiye Hepatit B Tanı ve Tedavi Kılavuzu",
    ),
    {
      title: "Türkiye Hepatit B Tanı ve Tedavi Kılavuzu",
      quality: 1,
    },
  );
  assert.deepEqual(chooseTitle(link("")), {
    title: "Eriskin bagisiklama rehberi 2024",
    quality: 0,
  });
  assert.equal(
    titleFromUrl("https://x.org/GINA-2026-Strategy-Report-WMS.pdf"),
    "GINA 2026 Strategy Report",
  );
});

test("guessYear prefers the title and ignores upload folders and date stamps", () => {
  assert.equal(
    guessYear(
      "2024 GINA Report",
      "https://g.org/wp-content/uploads/2025/05/x.pdf",
    ),
    "2024",
  );
  assert.equal(
    guessYear("Pocket guide", "https://g.org/wp-content/uploads/2025/05/x.pdf"),
    undefined,
  );
  assert.equal(
    guessYear("Rehber", "https://e.org/files/eriskin-rehberi-v-3-2023.pdf"),
    "2023",
  );
  assert.equal(
    guessYear(
      "Kılavuz",
      "https://f.org/kilavuzlar/Kilavuz-202002171723028.pdf",
    ),
    undefined,
  );
  assert.equal(
    guessYear("Yeni rapor (2019–2025)", "https://x.org/a.pdf"),
    "2025",
  );
});

test("robots.txt: * group, longest match wins, Allow wins ties, wildcards", () => {
  const rules = parseRobots(fx("robots-gina.txt"));
  const ok = (p: string) => robotsAllows(rules, `https://ginasthma.org${p}`);
  assert.equal(ok("/reports/"), true);
  assert.equal(ok("/wp-admin/x"), false);
  assert.equal(ok("/wp-admin/admin-ajax.php"), true);
  assert.equal(ok("/wp-content/uploads/private/a.pdf"), false);
  assert.equal(ok("/wp-content/uploads/2026/a.pdf"), true);

  const wild = parseRobots(
    "User-agent: *\nDisallow: /*.pdf$\nDisallow: /uploads/\nDisallow:\n",
  );
  assert.equal(robotsAllows(wild, "https://n.org/a/b.pdf"), false);
  assert.equal(robotsAllows(wild, "https://n.org/a/b.pdf?x=1"), true);
  assert.equal(robotsAllows(wild, "https://n.org/uploads/k.docx"), false);
  assert.equal(robotsAllows(parseRobots(""), "https://n.org/x"), true);
  // A bot-specific block does not apply to us.
  assert.equal(
    robotsAllows(
      parseRobots("User-agent: GPTBot\nDisallow: /\n"),
      "https://n.org/x",
    ),
    true,
  );
  // Consecutive User-agent lines share one group.
  const shared = parseRobots(
    "User-agent: a\nUser-agent: *\nDisallow: /private\n",
  );
  assert.equal(robotsAllows(shared, "https://n.org/private/x"), false);
});

// ---- site client ----

test("GINA: list + followed report page; robots-blocked PDF and languages handled", async () => {
  const cfg = org("int.gina").site!;
  const { client, requests } = siteTransport({
    "https://ginasthma.org/robots.txt": fx("robots-gina.txt"),
    "https://ginasthma.org/reports/": `<a href="https://ginasthma.org/2026-gina-strategy-report/">2026 GINA Strategy Report</a>`,
    "https://ginasthma.org/archived-reports/": fx("gina-archived.html"),
    "https://ginasthma.org/2026-gina-strategy-report/": fx("gina-2026.html"),
  });
  const r = await client.discover(cfg);
  assert.equal(r.complete, true);
  const byTitle = new Map(r.documents.map((d) => [d.title, d]));
  assert.ok(
    !byTitle.has("2023 Korean Pocket Guide"),
    "other languages excluded",
  );
  assert.ok(byTitle.has("2023 Turkish Pocket Guide"), "Turkish kept");
  assert.ok(![...byTitle.keys()].some((t) => /fake|commented/.test(t)));
  const blocked = r.documents.find((d) => d.url.includes("/private/"));
  assert.ok(!blocked, "members-only slides excluded by title");
  const current = r.documents.find((d) => d.url.includes("GINA-2026"));
  assert.equal(
    current?.title,
    "2026 GINA Strategy Report",
    "generic 'Download' text replaced by the link text of the followed page",
  );
  assert.equal(current?.pdfUrl, current?.url);
  assert.equal(
    current?.sourcePage,
    "https://ginasthma.org/2026-gina-strategy-report/",
  );
  assert.equal(byTitle.get("1995 GINA Report (test entry)")?.year, "1995");
  assert.equal(
    requests.filter((u) => u.endsWith("robots.txt")).length,
    1,
    "robots.txt cached",
  );
});

test("a PDF disallowed by robots.txt is listed but not offered for download", async () => {
  const { client } = siteTransport({
    "https://n.org/robots.txt": "User-agent: *\nDisallow: /uploads/\n",
    "https://n.org/kilavuzlar": `<a href="/uploads/k.pdf">Hipertansiyon Kılavuzu 2024</a>`,
  });
  const r = await client.discover({
    listUrls: ["https://n.org/kilavuzlar"],
    linkPattern: String.raw`\.pdf$`,
    guidelinePattern: "kılavuz",
  });
  assert.equal(r.documents.length, 1);
  assert.equal(r.documents[0].pdfUrl, undefined);
  assert.equal(r.documents[0].url, "https://n.org/uploads/k.pdf");
});

test("a listing page disallowed by robots.txt is never fetched", async () => {
  const { client, requests } = siteTransport({
    "https://n.org/robots.txt": "User-agent: *\nDisallow: /\n",
    "https://n.org/kilavuzlar": `<a href="/k.pdf">Kılavuz</a>`,
  });
  await assert.rejects(
    client.discover({
      listUrls: ["https://n.org/kilavuzlar"],
      linkPattern: "pdf",
      guidelinePattern: "kılavuz",
    }),
    /robots\.txt does not allow/,
  );
  assert.deepEqual(requests, ["https://n.org/robots.txt"]);
});

test("one failing listing page makes the result incomplete, not failed", async () => {
  const { client } = siteTransport({
    "https://n.org/robots.txt": 404,
    "https://n.org/a": `<a href="/a.pdf">Birinci Kılavuz 2020</a>`,
    "https://n.org/b": 500,
  });
  const r = await client.discover({
    listUrls: ["https://n.org/a", "https://n.org/b"],
    linkPattern: "pdf",
    guidelinePattern: "kılavuz",
  });
  assert.equal(r.complete, false);
  assert.equal(r.documents.length, 1);
  assert.match(r.warnings[0], /https:\/\/n\.org\/b/);
});

test("TKAD: detail pages are followed once and titled from the card link", async () => {
  const cfg = org("tr.tkad").site!;
  const { client, requests } = siteTransport({
    "https://www.tkad.org.tr/robots.txt":
      "User-agent: *\nDisallow: /wp-admin/\n",
    "https://www.tkad.org.tr/tkad-kilavuzlar/": fx("tkad-list.html"),
    "https://www.tkad.org.tr/ornek-hepatit-tani-ve-tedavi-kilavuzu/":
      fx("tkad-hbv.html"),
  });
  const r = await client.discover(cfg);
  assert.deepEqual(
    r.documents.map((d) => [d.title, d.year]),
    [["Örnek Hepatit Tanı ve Tedavi Kılavuzu", "2023"]],
  );
  assert.equal(
    requests.filter((u) => u.includes("ornek-hepatit")).length,
    1,
    "detail page fetched once although linked three times",
  );
  assert.ok(
    !requests.some((u) => u.includes("haber-yazisi")),
    "non-guideline pages not followed",
  );
  assert.ok(!requests.some((u) => u.includes("wp-json")));
});

test("follow list is capped", async () => {
  const links = Array.from(
    { length: MAX_FOLLOWED_PAGES + 3 },
    (_, i) => `<a href="/kilavuz-${i}">Kılavuz sayfası ${i}</a>`,
  ).join("");
  const { client, requests } = siteTransport({
    "https://n.org/robots.txt": 404,
    "https://n.org/list": links,
  });
  const r = await client.discover({
    listUrls: ["https://n.org/list"],
    followPattern: "kilavuz-",
    linkPattern: "pdf$",
    guidelinePattern: "kılavuz",
  });
  assert.equal(r.complete, false);
  assert.equal(
    requests.filter((u) => /kilavuz-/.test(u)).length,
    MAX_FOLLOWED_PAGES,
  );
});

test("Türk Yoğun Bakım: forms excluded, reviews kept as related", async () => {
  const cfg = org("tr.yogun-bakim").site!;
  const { client } = siteTransport({
    "https://yogunbakim.org.tr/robots.txt": 404,
    "https://yogunbakim.org.tr/kaynak/kilavuzlar/": fx("tybd.html"),
  });
  const r = await client.discover(cfg);
  const titles = r.documents.map((d) => d.title);
  assert.ok(!titles.some((t) => /onam/i.test(t)));
  assert.equal(titles.length, 4);
  const re = new RegExp(cfg.guidelinePattern, "i");
  const cls = (t: string) => classifySiteDocument(t, re);
  assert.equal(
    cls(
      "Örnek Durum’un Önlenmesi ve Tedavisine İlişkin Klinik Uygulama Kılavuzları",
    ).kind,
    "full-guideline",
  );
  assert.equal(
    cls("Örnek Sendrom Konsensus Raporu Türkçe çevirisi").kind,
    "consensus",
  );
  assert.equal(
    cls("Example Complication: a Comprehensive Review").relevance,
    "related",
  );
});

test("site classifier: kinds for drafts, pocket guides and change summaries", () => {
  const re = /GOLD|GINA|rehber|kılavuz/i;
  assert.equal(
    classifySiteDocument("Ekmud Eriskin Bagisiklama Rehberi 2026 TASLAK", re)
      .kind,
    "draft",
  );
  assert.equal(
    classifySiteDocument("Ekmud Eriskin Bagisiklama Rehberi 2026 TASLAK", re)
      .publicationStatus,
    "draft",
  );
  assert.equal(
    classifySiteDocument("2026 GOLD Pocket Guide", re).kind,
    "executive-summary",
  );
  assert.equal(
    classifySiteDocument("2027 GOLD Summary of Changes", re).kind,
    "supplement",
  );
  assert.equal(
    classifySiteDocument("2024 GINA Report with Tracked Changes", re).kind,
    "supplement",
  );
  assert.equal(
    classifySiteDocument("2027 GOLD Report", re).kind,
    "full-guideline",
  );
});

// ---- 0.5.1: script-opened cards, page headings, capitals ----

test("TEMD: cards opened by onclick are read; capitals become sentence case", async () => {
  const cfg = org("tr.temd").site!;
  const list = cfg.listUrls[0];
  const { client } = siteTransport({
    [list]: fx("temd-kilavuzlar.html"),
    "https://temd.org.tr/robots.txt": 404,
    "https://file.temd.org.tr/robots.txt": 404,
  });
  const r = await client.discover(cfg);
  assert.equal(r.complete, true);
  const byFile = new Map(r.documents.map((d) => [d.url.split("/").pop()!, d]));
  assert.equal(r.documents.length, 6);
  const dm = byFile.get("ornek-diabetes-2026.pdf")!;
  assert.equal(
    dm.title,
    "Diabetes mellitus örnek tanı ve izlem kılavuzu (2026)",
  );
  assert.equal(dm.year, "2026");
  assert.ok(dm.pdfUrl);
  const en = byFile.get("20191107-ornek-en.pdf")!;
  assert.equal(
    en.title,
    "Clinical practice guideline for an example condition (2019)",
  );
  const re = new RegExp(cfg.guidelinePattern, "i");
  for (const d of r.documents)
    assert.equal(
      classifySiteDocument(d.title, re).relevance,
      "guideline",
      d.title,
    );
});

test("onclick targets: window.open and location.href; javascript: skipped", () => {
  const links = extractLinks(
    `<div onclick="window.open('/a.pdf');"><a>A guide</a></div>
     <li onclick="location.href='b.pdf'">B guide</li>
     <span onclick="javascript:void(0)">x</span>`,
    "https://ex.org/x/",
  );
  assert.deepEqual(
    links.map((l) => [l.url, l.text]),
    [
      ["https://ex.org/a.pdf", "A guide"],
      ["https://ex.org/x/b.pdf", "B guide"],
    ],
  );
});

test("tidyCase: Turkish capitals, Latin words, acronyms; mixed case kept", () => {
  assert.equal(
    tidyCase("TİROİD HASTALIKLARI TANI VE TEDAVİ KILAVUZU"),
    "Tiroid hastalıkları tanı ve tedavi kılavuzu",
  );
  assert.equal(
    tidyCase("ADRENAL VE GONADAL HASTALIKLAR"),
    "Adrenal ve gonadal hastalıklar",
  );
  assert.equal(
    tidyCase("TEMD DIABETES MELLITUS KILAVUZU"),
    "TEMD diabetes mellitus kılavuzu",
  );
  assert.equal(tidyCase("2024 ESC Guidelines"), "2024 ESC Guidelines");
});

test("THBH: detail pages titled from their heading; shared file keeps the matching year", async () => {
  const cfg = org("tr.hipertansiyon-bobrek").site!;
  const list = cfg.listUrls[0];
  const base = "https://turkhipertansiyon.org/tr/icerik/uzlasi-raporlari-12/";
  const pdf2019 =
    "https://turkhipertansiyon.org/uploads/UserFiles/File/Ornek_Uzlasi-2019.pdf";
  const detail = (h: string, links: string) =>
    `<html><head><title>${h} | THBH</title></head><body><h1 class="mb-3">${h}</h1>${links}</body></html>`;
  const { client } = siteTransport({
    "https://turkhipertansiyon.org/robots.txt": 404,
    [list]: `<a href="${base}ornek-uzlasi-raporu-2015-1">Detay</a>
             <a href="${base}ornek-uzlasi-raporu-2019-2">Detay</a>`,
    [`${base}ornek-uzlasi-raporu-2015-1`]: detail(
      "Örnek Uzlaşı Raporu 2015",
      `<a href="${pdf2019}"></a>
       <a href="https://turkhipertansiyon.org/uploads/UserFiles/File/Ornek_Uzlasi_Sunumu.pdf">tıklayınız (Türkçe)</a>`,
    ),
    [`${base}ornek-uzlasi-raporu-2019-2`]: detail(
      "Örnek Uzlaşı Raporu 2019",
      `<a href="${pdf2019}"></a>`,
    ),
  });
  const r = await client.discover(cfg);
  const titles = Object.fromEntries(
    r.documents.map((d) => [d.url.split("/").pop(), d.title]),
  );
  assert.equal(titles["Ornek_Uzlasi-2019.pdf"], "Örnek Uzlaşı Raporu 2019");
  assert.equal(titles["Ornek_Uzlasi_Sunumu.pdf"], "Örnek Uzlaşı Raporu 2015");
});

test("Türk Nefroloji: listed from the page, PDFs not offered because robots.txt closes /uploads/", async () => {
  const cfg = org("tr.nefroloji").site!;
  const { client, requests } = siteTransport({
    "https://nefroloji.org.tr/robots.txt":
      "User-agent: *\nDisallow: /admin/\nDisallow: /uploads/\n",
    [cfg.listUrls[0]]: `
      <a href="../uploads/files/ornek-rapor.pdf">Örnek Hastalığı Olan Hastanın Yönetimi Uzman Görüşü Raporu 2026</a>
      <a href="https://nefroloji.org.tr/uploads/pdf/ORNEK KİTAP-CİLT-1.pdf">Örnek Nefroloji Kitabı Cilt1</a>
      <a href="https://nefroloji.org.tr/tr/buffer?gid=13">Hasta Eğitim Kitapçıkları</a>`,
  });
  const r = await client.discover(cfg);
  assert.equal(r.documents.length, 2);
  assert.ok(r.documents.every((d) => !d.pdfUrl));
  assert.ok(!requests.some((u) => u.includes("/uploads/")));
  const re = new RegExp(cfg.guidelinePattern, "i");
  const rel = r.documents.map(
    (d) => classifySiteDocument(d.title, re).relevance,
  );
  assert.deepEqual(rel, ["guideline", "related"]);
  assert.equal(r.documents[0].year, "2026");
});
