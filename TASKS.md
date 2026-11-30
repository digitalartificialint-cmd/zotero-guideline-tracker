# Tasks

**Türkçe:** [TASKS.tr.md](TASKS.tr.md)

## Phase 1 — Plugin Foundation (v0.1.0) — implemented, awaiting manual review in Zotero

- [x] Inspect repository and real template APIs (scaffold 0.9.4, toolkit 6, zotero-types 4.1.3)
- [x] Add-on name, ID and version; build infrastructure kept
- [x] Track as Guideline / Stop Tracking Guideline menus (`Zotero.MenuManager`)
- [x] Read, validate and persist item identity and metadata
- [x] Prevent duplicate tracking by libraryId + itemKey
- [x] Manage `ZGT:Tracked` only; user tags untouched
- [x] Confirm before untracking; never delete items
- [x] Preferences: tracking, automatic check, interval (no scheduler)
- [x] JSON schemaVersion, validation, atomic write, corruption recovery
- [x] Unit tests: DOI normalization, duplicates, removal, invalid items, storage
- [x] Build and XPI; manual installation steps in README
- [x] README, docs/PRD.md, docs/ARCHITECTURE.md, docs/ROADMAP.md, TASKS.md, CHANGELOG.md
- [ ] **Manual run in a GuidelineTrackerDev profile** (docs/MANUAL-TESTS.md) — not done yet
- [x] In-Zotero start-up test (`npm test`) — runs in CI on Linux

### Decisions (closed in 1.0.0)

- Add-on ID: `guideline-tracker@example.org` is permanent (it cannot change after publishing); update URL: GitHub releases.
- License: AGPL-3.0-or-later for 1.0.0; PolyForm Noncommercial 1.0.0 from 1.1.0 (template code rewritten).
- `strict_max_version` 10.* (8.0–10.x); Zotero 11 stays closed until tested.

## Phase 2 — Catalog Data + PubMed/Crossref Discovery (v0.2.0) — implemented, awaiting manual review in Zotero

- [x] Catalog data (specialties, INT/TR groups, organizations) + validation
- [x] PubMed provider (ESearch/ESummary), NCBI limits, POST bodies, fixtures
- [x] Crossref provider (work lookup, update relations), fixtures
- [x] HTTP: timeout, rate limit, bounded retry, 429/Retry-After, cache
- [x] Classification (relevance + kind + status) and PMID/DOI dedup
- [x] Discovery service: isolation, incomplete marking, overlap prevention, cancellation, check history
- [x] Schema 2 + migration from schema 1
- [x] Minimal trigger: Tools → Update Guideline Catalog (no catalog browser yet)
- [x] Live check of all 27 configured organizations (2026-11-30): all complete, 2,599 records, 1,540 classified as guidelines
- [x] Run inside Zotero — the user ran the catalog update in Zotero
- [x] Remaining INT organizations on PubMed — done in 0.4.0 except ERA (ambiguous acronym), NICE, WHO, CDC, NCCN (NICE and WHO added in 1.2.0)

### Known limitations

- Title patterns are heuristics; some guidelines land in "related" and a few papers about guidelines land in "guideline". Nothing is deleted; the UI (Phase 3) will show both.
- Only newest 1000 PubMed records per organization since 2010; more is marked incomplete.
- Crossref rarely has update relations for these journals (e.g. OUP corrections carry none).

## Phase 3 — Catalog Browser + Import (v0.3.0) — implemented, awaiting manual review in Zotero

- [x] Catalog window (specialty → group → organization), search, filters, counts
- [x] In-library marking by DOI/PMID
- [x] Multi-select import via Zotero.Translate.Search (DOI → PMID fallback), no duplicates
- [x] Optional PDF via Zotero.Attachments.addAvailableFile; failure keeps metadata
- [x] Imported items tagged and tracked
- [x] Unit tests for the view model
- [x] Collection filing (0.3.1): Kılavuzlar/Branş/Kuruluş, root only, or none; existing items can be filed too
- [ ] Group libraries — not supported yet (My Library only)
- [x] "Superseded" marking between versions — done in Phase 5 with family grouping
- [x] Run inside Zotero — the user used the catalog window and import in Zotero 10.0.9

## Phase 4 — Official Site Providers (v0.4.0) — implemented, awaiting manual review in Zotero

- [x] Generic, data-driven site provider (listing pages, one-level detail pages, link/exclude/guideline patterns)
- [x] robots.txt parser (RFC 9309 longest match, wildcards) applied to every page and PDF
- [x] Sites: GOLD, GINA, TKD, TKAD, EKMUD, HİDER, Türk Yoğun Bakım Derneği (live check 2026-11-30)
- [x] TR societies via their journals on PubMed: TKD, THD, TGD, TTD
- [x] 24 more INT organizations on PubMed
- [x] `url:` documents, schema 3, import as "report" + permitted PDF, URL-based in-library detection
- [x] Saved-page fixtures and tests (103 unit tests)
- [ ] Run inside Zotero — importing a report item with PDF not yet tried (Turkish guidelines were seen in the catalog)
- [ ] Still link-only (no static list, JavaScript-rendered, robots-blocked or licence-restricted): CDC, NCCN, ERA; TİHUD (list comes from /api/, which robots.txt disallows), Türk Nöroloji D. (guideline pages need a member login), KLİMİK (no guideline list; news posts only), TTOD, TRD (no guideline page), AID, Akademik/Türk Geriatri (mostly patient brochures), TÜSAD (no guideline list), TARD (Akademi search page, dynamic), Sağlık Bakanlığı (partly covered through HİDER). Their journals are hardly in PubMed (checked 2026-11-30). TEMD and THBH added in 0.5.1.

### Known limitations

- Site titles come from link text; when a site links only a file, the title is built from the file name (e.g. EKMUD, without Turkish characters).
- Year comes from the title or file name; many Turkish documents have none.
- A document that disappears from a site stays in the catalog (nothing is deleted).
- Site layouts change; a changed page yields fewer or no documents and the organization is reported with a warning or error.

## Phase 5 — Update Tracking (v0.5.0) — implemented, awaiting manual review in Zotero

- [x] §9 matching engine (src/core/matcher.ts): organization, topic, document type, title, official relation; weights .25/.30/.15/.15/.15; ≥90 strong, 70–89 review, <60 dropped; without Crossref evidence the maximum is 85
- [x] Topic similarity weighted by the organization's own titles (IDF), with cuts for different qualifiers (hepatitis B/C, type 1/2), different specific words (probiotics/prebiotics, ADA sections) and narrower topics (HCV in CKD vs CKD)
- [x] Same-edition check for corrections; Crossref updated-by / retraction
- [x] Status derivation: withdrawn > superseded (accepted full revision only) > update-available > partial-update > review-required > unknown > current; failed checks never give "current"
- [x] Storage schema 4 (families, versions, candidates validated; decisions survive re-checks)
- [x] Guideline Updates window: filters, search, per-item check, accept (confirm) / reject / undo, scroll kept
- [x] Accept: import or reuse, same collection, relate items, tags (Superseded only for a full revision; FocusedUpdate/Draft never supersede)
- [x] Full-text PDF chain: site PDF (robots.txt) → PMC Open Access (NLM S3 data set, OA only) → Zotero Find Available PDF; used by catalog import, accept, "Download missing PDFs" and item menu
- [x] Unit tests (124)
- [ ] Manual run inside Zotero (window, accept flow, PDF download not yet run in Zotero)
- [ ] Group libraries — still My Library only

### Known limitations

- PMC Open Access covers few society guidelines (live sample of 25 ESC records: 0); most free PDFs come through Zotero's Find Available PDF (Unpaywall / your resolvers).
- Yearly series with the same title (e.g. ADA Standards sections) are offered as newer versions for review; the user decides.
- Matching uses titles; a renamed guideline may be missed or need manual review.

## Phase 6 — Dashboard (v0.6.0) — implemented, awaiting manual review in Zotero

- [x] Pure dashboard model (src/ui/dashboardModel.ts): rows, filters, totals, source problems, version history, evidence lines, official page link
- [x] Guideline Dashboard window replaces the Guideline Updates window: tiles, organization filter, search, table (local version, candidate, last check, last successful check, source, status)
- [x] Detail: reasons, candidates with §9 evidence and source evidence, accept (confirm) / reject / undo, version history, per-source check state, official page
- [x] Error/problem states (failed, incomplete, never checked, link-only) separate from empty states
- [x] Item menu: Show Guideline Version History, Open Official Guideline Page; Check for Updates opens the dashboard on the item
- [x] Shared DOM helpers (src/ui/dom.ts) with native Zotero drop-downs; window closed on shutdown; scroll and search caret kept
- [x] Unit tests (dashboard model)
- [ ] Manual run inside Zotero (rendered only in a stubbed browser harness so far)

### Known limitations

- Version history shows what the catalog knows about a family; editions never found by PubMed or a site are missing.
- The official page is the best link known (document URL, DOI/PubMed, then the organization's site); it is not checked for being the canonical page.

## Phase 7 — Scheduler (v0.7.0) — implemented, awaiting manual review in Zotero

- [x] Pure policy (src/core/schedule.ts): due time, overdue at startup, retry backoff (30 min doubling, capped at the interval), weekly full catalog, per-source backoff (6 h doubling, max 7 days), notification selection
- [x] Scheduler (src/services/scheduler.ts, injected deps): startup delay 2 min, 15 min ticks, one run at a time, steps aside for user jobs, cancel on stop, check history entry per run
- [x] Runtime (src/services/schedulerRuntime.ts): prefs, quiet catalog / update / PDF runs, notification popups, status text
- [x] Provider error isolation: a failing source never fails the others; all sources failing = failed run, never "current"
- [x] Notification dedup by candidate / document id (stored); first fill of an organization and the first automatic run do not flood; drafts optional; one warning after 3 failed runs
- [x] Settings: notifications, drafts, automatic permitted PDF (off); status line in settings and dashboard
- [x] Storage schema 5 (scheduler, notified, failureCount) with migration
- [x] Shutdown: timer cleared, running job cancelled
- [x] Unit tests (scheduler policy, scheduler with fakes, migration, repository)
- [ ] Manual run inside Zotero (timers and popups not yet run in Zotero)
- [ ] ETag / Last-Modified conditional requests (AGENTS §11, "if supported") — not done; sources are polite through the weekly catalog limit and robots.txt

### Known limitations

- Runs only while Zotero is open; no background service.
- Notifications are Zotero popups (they cannot be clicked to open the dashboard).
- Catalog-wide news only covers organizations with an automatic source.

## Phase 8 — Archive & Comparison (v0.8.0) — implemented, awaiting manual review in Zotero

- [x] Page-aware text (src/compare/extract.ts): Zotero PDF worker full text split on form feeds; running headers/footers removed; printed page labels (page-number lines and running headers) kept apart from PDF pages; empty/scanned pages, missing page breaks, truncation and failed extraction reported
- [x] Segmentation: headings (numbered / capitals), paragraphs (joined across page breaks), tables (captions, numeric rows), recommendations (grading marks and recommendation wording, English and Turkish)
- [x] Grades: ESC, ACC/AHA, GRADE, strength statements, Turkish class/level; compared only within one organization and system (§12.8)
- [x] Numbers with units extracted and compared for changed pairs (§12.7)
- [x] Deterministic diff (src/compare/diff.ts): patience alignment of identical blocks, indexed best-first pairing of similar blocks (same gap ≥ 0.5, moved ≥ 0.65), word diff (≥ 0.6), "only in A/B" never called removed/new (§12.6)
- [x] Report (src/compare/report.ts): Markdown and JSON export with locations and review state (§12.9)
- [x] Comparison window: filters, search, PDF page links (Zotero Reader), review marks and status (schema 6), export
- [x] Entry points: item menu "Compare Guideline Versions"; dashboard version history "Compare"
- [x] Archive: link editions as related; add replaced editions to "Archived Guidelines" (confirmation, nothing removed)
- [x] Unit tests (synthetic guideline pages; determinism; performance) — also checked on real PDFs from the local library with a pdf.js stand-in: 499-page identical pair → 0 differences; ATA 2015 vs 2025 (133/145 pages) → 0.3 s, dose/duration and grade changes with page locations
- [ ] Manual run inside Zotero (PDF worker output, Reader page links, window, export)
- [ ] §12.5 matching of recommendations by population/intervention/outcome — not done (needs structured extraction; Phase 9 AI was dropped, so it stays out of scope)

### Known limitations

- Tables are not reconstructed as tables; their rows are compared as text.
- Heavily rewritten editions give many "only in A/B" blocks; that is expected and not a judgement.
- Grade detection is pattern-based; unusual grading notations are missed (shown as plain text).
- Printed page labels are found only when the page number stands alone or at the edge of a running header.

## Phase 9 — Local AI — dropped

Not implemented, by the user's decision (2026-11-30); the plugin connects to no AI service.

## Phase 10 — Public Release (v1.0.0)

- [x] Multi-organization check: live run of all 70 automatic sources (2026-11-30): 70/70 complete, 4,858 documents, 3,177 guidelines (docs/RELEASE.md §2)
- [x] Critical test matrix (AGENTS.md §15) mapped to tests; Zotero-only rows to manual tests (docs/RELEASE.md §3)
- [x] Compatibility: manifest 8.0–10.*; verified only on Zotero 10.0.9 macOS; no unverified claims (README, docs/RELEASE.md §4)
- [x] Localization: en-US/tr-TR parity test incl. run-time keys (tests/unit/locale.test.ts)
- [x] Accessibility: keyboard access for all clickable elements, focus kept across re-renders, focus ring, ARIA names/pressed/current, non-colour stale marker, reduced motion
- [x] Documentation: README (en) + README.tr.md, docs/DEVELOPMENT.md, docs/MANUAL-TESTS.md (1–48), docs/RELEASE.md; Turkish `.tr.md` versions of all English documents
- [x] License (1.0.0): AGPL-3.0-or-later (template is AGPL; changed in 1.1.0); LICENSE.txt and THIRD-PARTY-NOTICES.txt in the XPI; test (tests/unit/license.test.ts)
- [x] XPI distribution prepared: GitHub release update.json/XPI URLs, CI runs unit tests
- [ ] Manual tests in Zotero (dashboard, scheduler, comparison, keyboard, install/upgrade/uninstall) — docs/RELEASE.md §7
- [ ] Windows and Zotero 8/9 runs (Linux: CI start-up test only)
- [x] Published 2026-11-30: GitHub release v1.0.0 (XPI + update.json on the `release` tag); CI green (lint, type check, unit tests, build, Zotero start-up test on Linux)
- [x] `main` branch protected: no deletion or force push; pull requests need lint/build/test to pass

## 1.1.0 — Noncommercial license

- [x] License changed to PolyForm Noncommercial 1.0.0 (user's decision); 1.0.0 stays AGPL
- [x] Template-derived code rewritten: bootstrap.js, src/main.ts, src/lifecycle.ts, src/platform/ (strings, prefs, windows, log, popups, file dialog); template utils/hooks/addon/index removed; new icons; own build config, CI/release workflows, dependabot, .env.example, eslint config; VS Code settings and template bots removed
- [x] Tests: license text, Required Notice, notices file, template files absent (196 unit tests)
- [ ] Run inside Zotero (start-up, menus, preferences pane, popups, export dialog) — CI start-up test on Linux; macOS by the user

## 1.2.0 — Child and adolescent psychiatry

- [x] New specialty `cocuk-ergen-psikiyatri`; PubMed sources AACAP, AAP (mental health only), ESCAP, WFADHD, APA; TR consensus source
- [x] Classifier: "practice parameter" and "clinical report" titles are full guidelines; classifier tests with real titles
- [x] NICE for every specialty through PubMed's NCBI Bookshelf records (`int.nice-<specialty>`, title-word topic filters); PubMed reader reads book records; NICE pattern marked `anonymousTitles` (needs the guideline publication type; not used to infer organizations)
- [x] WHO for every specialty the same way (`int.who-<specialty>`, English only; `publisherPattern` drops other publishers' records); shared `SPECIALTY_TOPICS`
- [x] Live check of all 106 sources (2026-11-30): 106/106 complete, 5,360 documents, 3,627 guidelines
- [ ] NICE updates guidelines in place (same PubMed record, new date): detect this as an update
- [ ] Run inside Zotero: catalog update and the new specialty in the catalog window

## Next

All phases are implemented (Phase 9 dropped). Remaining: the manual checks in docs/RELEASE.md §7; fixes go out as 1.0.x.
