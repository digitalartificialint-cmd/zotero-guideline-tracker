# Changelog

**Türkçe:** [CHANGELOG.tr.md](CHANGELOG.tr.md)

## 1.2.0 — 2026-11-30

- **New specialty: child and adolescent psychiatry** (requested by clinicians). Sources read from PubMed:
  - AACAP: Practice Parameters and Clinical Practice Guidelines (J Am Acad Child Adolesc Psychiatry);
  - AAP: mental-health guidelines and clinical reports only (Pediatrics), such as ADHD, GLAD-PC and autism;
  - ESCAP: European guidelines in Eur Child Adolesc Psychiatry (ESSTS Tourette guidelines, European ADHD Guidelines Group, ESCAP autism guidance);
  - World Federation of ADHD: International Consensus Statement;
  - APA (American Psychiatric Association): practice guidelines. Most are for adults; listed for those that also cover adolescents, such as eating disorders;
  - "TR consensus — child and adolescent psychiatry": Turkish consensus papers on PubMed (few so far).
- **NICE in every specialty:** NICE guidelines are now read through PubMed, which indexes them as NCBI Bookshelf book records. One NICE source per specialty, chosen by title words (for example ADHD, autism and depression for child and adolescent psychiatry; heart failure and hypertension for cardiology). About 210 NICE guidelines. They are added to Zotero as books through Zotero's PubMed import and link to the Bookshelf page.
  - NICE updates a guideline in place, so a new NICE version usually keeps its PubMed record and only the date changes. Update tracking may not show it as a new edition.
  - The PubMed reader now reads book records (title, publisher, Bookshelf link). A NICE record counts as a guideline only if PubMed tags it as one, and NICE is never guessed as the organization of an item from its title alone.
- **WHO in every specialty:** WHO guidelines are read the same way (NCBI Bookshelf book records, English only), with the same title-word filters as NICE; for child and adolescent psychiatry, for example, mhGAP and the WHO guidelines on adolescent mental health and on parenting. About 185 WHO guidelines. Records of other publishers that the search also returns are left out.
- CADDRA (Canadian ADHD guidelines) is not included: its guidelines are sold or available to members only.
- **Document type:** titles with "practice parameter" or "clinical report" are now classified as full guidelines. This also corrects older AAN "Practice parameter" guidelines, which were "unknown".
- Live check of all 106 sources: 106/106 complete, 5,360 documents, 3,627 guidelines.

## 1.1.0 — 2026-11-30

- **License:** from this version the plugin is licensed under the PolyForm Noncommercial License 1.0.0. Commercial use is not allowed; 1.0.0 and earlier stay under AGPL-3.0-or-later. See README "License".
- **Rewrite of the start-up code:** the parts that came from the AGPL plugin template were written anew so the new license can apply:
  - start-up (`addon/bootstrap.js`);
  - entry point and lifecycle (`src/main.ts`, `src/lifecycle.ts`);
  - helpers for strings, preferences, windows, log, popups and file dialogs (`src/platform/`);
  - in-Zotero test, build configuration, GitHub workflows and `.env.example`.
- The template's VS Code settings and bots were removed.
- **New icon:** a document with a check mark.
- **Behaviour:** unchanged. 196 unit tests; a test checks that the template files do not come back.

## 1.0.0 — 2026-11-30

First public release (Phase 10), published on GitHub on 2026-11-30.

- Keyboard: everything clickable in the catalog, dashboard and comparison windows can be reached with Tab and used with Enter/Space (specialty list, organization chips, dashboard tiles and rows, links, filters). Dashboard rows: ↑/↓ move the selection, Enter on the selected row shows the item in Zotero. Focus stays on the same element after the window redraws. Visible focus ring.
- Screen readers: search boxes, drop-downs and row checkboxes have names; toggle buttons report whether they are pressed; the selected dashboard row is marked.
- A failed latest check is shown with ⚠ and an explanation next to the last successful date, not only in orange. Reduced-motion settings are respected.
- Compatibility: the manifest now allows Zotero 8.0–10.x. Zotero 11 is not allowed until tested.
- Distribution: update manifest and XPI links point to GitHub releases (`digitalartificialint-cmd/zotero-guideline-tracker`); CI also runs the type check and unit tests.
- License: the XPI now contains LICENSE.txt (AGPL-3.0-or-later) and THIRD-PARTY-NOTICES.txt (zotero-plugin-toolkit, MIT).
- Documentation: README rewritten as a user guide in English (README.md) and Turkish (README.tr.md): features, compatibility, install, network and privacy, copyright, data and uninstall, limitations. Development notes and the manual test list moved to docs/DEVELOPMENT.md and docs/MANUAL-TESTS.md (new keyboard and release checks 42–48). docs/RELEASE.md: test report (live check of all 70 sources, §15 test matrix, compatibility) and release checklist.
- Turkish versions (`.tr.md`) of every English document: CHANGELOG, TASKS, RELEASE, ARCHITECTURE, PRD, ROADMAP.
- Tests: localization parity (en-US/tr-TR messages, attributes, variables, run-time keys) and license/release metadata checks. 195 unit tests.
- Phase 9 (local AI) was dropped; the plugin has no AI component.
- README: "Telif ve kullanım" section — PDFs are for personal use; redistribution may infringe copyright; site terms of use are not checked automatically.
- Site test pages replaced with synthetic pages written for ZGT (invented titles and file names; only the link structure resembles the real sites).

## 0.8.2 — 2026-11-30

- Fix (continued): the catalog, dashboard and comparison windows now load Firefox's base stylesheet (chrome://global/skin/global.css), as Zotero's own windows do. Without it the drop-down menus opened on macOS with no background, so their items floated as text over the window and outside it.

## 0.8.1 — 2026-11-30

- Fix: the catalog window's footer showed the collection list's items painted on top of each other (ghost menus). Choosing an option re-rendered the window and removed the drop-down while macOS was still fading its menu out. Drop-downs now act only after their menu has closed (catalog, dashboard, comparison), and the footer keeps the same drop-down instead of recreating it on every checkbox click.

## 0.8.0 — 2026-11-30

- Compare guideline versions: item menu "Compare Guideline Versions" (two selected items with PDFs, or one item and another edition of the same guideline in the library) and "Compare" next to each edition in the dashboard's version history. The older edition is A, the newer B.
- The PDF text is read locally with Zotero's own PDF reader component, page by page; nothing is sent anywhere. Running headers and footers are removed; the PDF page and the printed page number are kept separately. Pages without text (scanned or image pages), missing page breaks and unreadable PDFs are reported, never hidden.
- The text is split into headings, paragraphs, tables and recommendations (by grading marks such as "I A", "(1B)", "COR 2a LOE B-NR", "Strong recommendation", "Öneri sınıfı / Kanıt düzeyi", and by wording such as "is recommended", "önerilir").
- Deterministic comparison: identical text is aligned (patience diff); similar paragraphs are paired as changed (moved text included); the rest is listed as "only in A" / "only in B" — not matched, which never means removed or new. Changes in numbers with units (doses, thresholds, durations) and in recommendation grades are shown with their location. Grades are compared only within one organization and one grading system.
- Comparison window: filters (grades/numbers/recommendations, recommendations, changed, only in A, only in B, all), search, word-level highlighting, location links that open the PDF at the page, review marks per difference and a review status for the comparison (stored; same PDFs give the same marks again), export to Markdown or JSON.
- Archive: in the dashboard's version history, "Link editions as related" (each edition to the next by date) and "Archive replaced editions…" (adds editions replaced by a later full revision to "Clinical Guidelines / Archived Guidelines"; they stay in their other collections). Both ask first; nothing is deleted or changed.
- Storage schema 6 (comparison review state; no PDF text is stored).
- No clinical interpretation is generated.

## 0.7.0 — 2026-11-30

- Automatic checks while Zotero is open (Settings → Guideline Tracker → "Check tracked guidelines automatically", every 6/12/24/168 hours; off by default). An overdue check starts about two minutes after Zotero opens; a timer looks every 15 minutes whether one is due.
- Each automatic run refreshes the whole catalog at most once a week (skipping sources in backoff), then checks the tracked guidelines, keeps status tags in step, and optionally adds missing full-text PDFs by the permitted means ("After an automatic check, add missing full-text PDFs", off by default).
- No overlap: an automatic run never starts, and steps aside, while a catalog update, update check or PDF download started by the user is running; one automatic run at a time.
- Backoff: after a failed run the next try comes after 30 min, 1 h, 2 h … up to the interval. A source whose check fails is skipped for 6 h, 12 h … up to 7 days; one failing source never fails the others. A run in which every source failed counts as failed and never as "current".
- Notifications, each finding only once (remembered by candidate or document id): new version candidates (with score) and new guidelines in the catalog (not on an organization's first fill, not related papers or corrections). Drafts can be left out. The first automatic run does not repeat candidates already shown. After three failed runs in a row one warning is shown.
- Check history records every automatic run; the dashboard and the settings pane show the next and the last automatic check.
- Storage schema 5 (scheduler state, notified ids, per-source failure count); older files are migrated.
- Shutdown clears the timer and cancels a running automatic job.

## 0.6.0 — 2026-11-30

- Guideline Dashboard (Tools → Guideline Dashboard…) replaces the Guideline Updates window. Totals as tiles (tracked, needs attention, update available, partial update, review required, unknown, not checked, current); clicking a tile filters. Organization filter and search over title, topic, organization, DOI/PMID and candidate titles.
- Table per tracked guideline: status, tracked version, organization, best pending candidate (score, year, type), last check, last successful check (stale dates highlighted), source type.
- Detail pane: status and reasons, every candidate with the §9 evidence bars (organization, topic, type, title, official relation), source evidence (provider, date, link), accept (with confirmation) / reject / undo; version history of the guideline family (known editions, corrections, candidates, the tracked item, superseded and partial-update marks); per-source check state.
- Source problems shown separately from empty results: failed or incomplete catalog checks, organizations never checked, link-only organizations.
- Item menu: "Show Guideline Version History" and "Open Official Guideline Page" for tracked items; "Check Guideline for Updates" opens the dashboard on that item.
- The dashboard window is closed on plugin shutdown; scroll position and the search caret are kept across updates.

## 0.5.4 — 2026-11-30

- Rheumatology: Türkiye Romatoloji Derneği recommendations (PubMed; Clin Exp Rheumatol and others) and a new source, TLAR (Türkiye Romatizma Araştırma ve Savaş Derneği).
- New "TR uzlaşı" PubMed sources for oncology, allergy, geriatrics and neurology: Turkish consensus/recommendation papers by title, for specialties whose societies have no readable list. They are labelled as not being a society.
- Papers about guidelines are excluded more strictly: surveys, compliance/adherence studies, cost analyses, retrospective and cross-sectional studies.

## 0.5.3 — 2026-11-30

- Türk Nefroloji Derneği: documents of the "Kılavuz ve Kitaplar" page (consensus and expert-opinion reports, Turkish KDIGO translations, books as related). robots.txt closes /uploads/, so the PDFs are listed with their link but never downloaded.
- Full-text PDF: Zotero's Find Available PDF is not used for a web document without DOI/PMID when the site's robots.txt disallows its URL.

## 0.5.2 — 2026-11-30

- Fix: the item context menu (Track as Guideline, Stop Tracking, Check Guideline for Updates, Download Full-Text PDF) never appeared. Zotero 8 refuses top-level separators in plugin item menus and dropped the whole menu; the separator is removed. A refused registration is now logged.

## 0.5.1 — 2026-11-30

- TEMD (Türkiye Endokrinoloji ve Metabolizma Derneği): guidelines and archive of earlier editions from the society's page, 2009–2026, with public PDFs (about 40 documents). The page opens documents by script (`onclick`); the site reader now understands such cards.
- THBH (Türk Hipertansiyon ve Böbrek Hastalıkları Derneği): consensus reports, titled from each report page's heading.
- Titles written in capitals become sentence case with Turkish rules (Latin words such as "diabetes mellitus" and acronyms such as TEMD kept right); Turkish capital letters (KILAVUZ, TEDAVİ) are recognised when classifying.
- When a site links one file from several pages, the title whose year matches the file is kept.
- Catalog window: the type filter and the collection choice are native Zotero drop-downs; the HTML drop-down showed its options as loose text over the window.

## 0.5.0 — 2026-11-30 (Phase 5, unreleased)

- Update tracking (§9): Tools → Guideline Updates… window and item menu "Check Guideline for Updates". The catalog is refreshed for the organizations involved, Crossref update/retraction data is read, and newer documents are scored (organization, topic, type, title, official relation). Without official evidence the score is at most 85, so a candidate always needs review.
- Topic matching weighted by each organization's own titles; different qualifiers, series sections and narrower topics are not offered as new versions.
- Statuses and tags: Current, UpdateAvailable, ReviewRequired (also for focused updates), Superseded (only after the user accepts a full revision), Withdrawn; a failed or incomplete check is "unknown", never current.
- Accept / reject / undo per candidate. Accept imports the new version into the old item's collection (or reuses the existing item), relates both items and records the decision. The old item's data is never changed. No automatic supersede.
- Full-text PDFs from permitted sources: the organization's public PDF (robots.txt), PMC Open Access (NLM data set, open-access articles only), then Zotero's Find Available PDF (Unpaywall, DOI page, the user's resolvers). Used for catalog import, accepted updates, "Download missing PDFs" for tracked items and the item menu. Paywalls are never bypassed.
- Storage schema 4 (additive migration from 3).

## 0.4.0 — 2026-11-30 (Phase 4, unreleased)

- Website discovery for organizations that publish guidelines on their own sites: GOLD, GINA, TKD (national guidelines page), TKAD, EKMUD, HİDER (national list, mostly Ministry of Health documents), Türk Yoğun Bakım Derneği. Data-driven configuration per organization (listing pages, link pattern, optional one-level detail pages, exclusions, guideline words).
- robots.txt is read and honoured for every page; a disallowed listing page is never fetched; a PDF is offered for download only if robots.txt allows its path. 1.5 s between requests per run, bounded retries, no login or paywalled pages.
- Turkish societies through their journals on PubMed: TKD (Anatol J Cardiol / Turk Kardiyol Dern Ars, together with the site), THD (Turk J Haematol), TGD (Turk J Gastroenterol), TTD (Turk Thorac J / Thorac Res Pract).
- 24 more international organizations on PubMed: USPSTF, EHA, BSH, ISTH, EASD, ATA, ETA, AACE, ESGE, ECCO, ESPEN, EAACI, WAO, AGS, EuGMS, ESH, HRS, BTS, CHEST, SCCM, AHA ECC, ILAE, IHS, MDS. Live check 2026-11-30: 61 organizations, all complete, 4,730 records, about 3,100 classified as guidelines.
- Documents without DOI/PMID (`url:` ids): imported as Zotero "report" items (organization as author, date, URL, language); the PDF is attached from the public URL when allowed. "In library" detection also by URL.
- Storage schema 3 (additive: url, pdfUrl, sourcePage, language) with migration from schema 2.
- Stricter exclusion of papers about guidelines (appraisals, adherence/validation studies, "according to …" etc.).
- Build no longer overwrites an existing XPI of the same version (`ZGT_OVERWRITE=1` to rebuild the version in development). Note: the 0.3.1 XPI was overwritten by an in-progress build before this guard existed and has been removed; 0.4.0 contains all 0.3.1 features.

## 0.3.1 — 2026-11-30

- Catalog import files guidelines into a collection: `Kılavuzlar / Specialty / Organization` (default), `Kılavuzlar` only, or no collection. Chosen in the catalog window footer; root name in preferences.
- Missing collections are created after confirmation; existing collections with the same name are reused; nothing is renamed, moved or deleted.
- Guidelines already in the library can be selected and filed into the collection (only collection membership changes).

## 0.3.0 — 2026-11-30 (Phase 3, unreleased)

- Tools → Guideline Catalog… window: specialty sidebar (parent includes sub-specialties) with counts, International / Turkey tabs, organization chips (planned organizations shown dashed), search, type filter, toggles for related papers and corrections.
- List: year, organization, title (opens PubMed/DOI), journal, type, status (in library, retracted, related, added/failed).
- "In library" detection by DOI/PMID over My Library (read-only index).
- Import selected documents with Zotero's own identifier lookup (DOI, then PMID), duplicates skipped, ZGT:Tracked tag and automatic tracking; optional Zotero "Find Available PDF"; confirmation, progress, stop.
- List scroll position and search focus are kept across refreshes.

## 0.2.0 — 2026-11-30 (Phase 2, unreleased)

- Guideline catalog (docs/CATALOG.md): 14 specialties (internal medicine and sub-specialties, cardiology, pulmonology, infectious diseases, intensive care, neurology), international and Turkish groups, ~80 organizations.
- PubMed discovery configured and checked against live PubMed for 27 international organizations; others listed as planned.
- PubMed E-utilities client (ESearch/ESummary, POST so an API key never appears in URLs) and Crossref work lookup (update/retraction relations).
- HTTP client: timeout, per-host rate limit (NCBI 3/s, 10/s with key; Crossref 1/s), bounded retries with backoff, 429/Retry-After, in-memory cache.
- Heuristic classification: guideline vs related paper; full guideline, focused update, executive summary, corrigendum, supplement, consensus, draft; retractions flagged.
- Dedup by identical PMID/DOI only; joint guidelines linked to all organizations; parallel publications are not merged.
- Discovery service: sequential, per-organization error isolation, incomplete results marked, last successful check kept, overlap prevention, cancellation.
- Storage schema 2 with migration from schema 1; compact JSON.
- Tools menu: Update Guideline Catalog / Cancel; progress window. Preferences: optional contact email and NCBI API key.
- Tests: 72 unit tests (fixtures from real PubMed/Crossref responses); `scripts/live-discovery.ts` for live checks.

## 0.1.0 — 2026-11-30 (Phase 1, unreleased)

- Project created from windingwind/zotero-plugin-template; template examples removed.
- Add-on identity: Guideline Tracker, `guideline-tracker@example.org` (temporary ID).
- Item context menu: Track as Guideline / Stop Tracking Guideline (single regular item).
- Local JSON store (schema 1) with validation, atomic write, `.bak` backup, corrupt-file copy and recovery, read-only mode for newer schemas, single-writer queue.
- DOI/PMID normalization; duplicate prevention by libraryId + itemKey.
- Plugin-owned `ZGT:Tracked` tag; confirmation before untracking; items are never deleted.
- Preferences: tracking enabled, automatic check, check interval (stored only; no scheduler).
- English and Turkish localization.
- Node unit tests for normalization, metadata, eligibility and storage.
