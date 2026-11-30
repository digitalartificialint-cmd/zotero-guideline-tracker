# Release 1.0.0 — test report and checklist

**Türkçe:** [RELEASE.tr.md](RELEASE.tr.md)

**License:** from 1.1.0 PolyForm Noncommercial 1.0.0 (1.0.0: AGPL-3.0-or-later).

**Status: published on 2026-11-30** as [v1.0.0](https://github.com/digitalartificialint-cmd/zotero-guideline-tracker/releases/tag/v1.0.0). The release asset was checked against the local build (same SHA-512), and `update.json` on the `release` tag lists 1.0.0. The manual checks in §7 were not done before publishing; problems found there are fixed in 1.0.x.

## 1. Automated checks

| Check                        | Command              | Result                                  |
| ---------------------------- | -------------------- | --------------------------------------- |
| Formatting and lint          | `npm run lint:check` | clean                                   |
| Type check                   | `npm run typecheck`  | clean                                   |
| Unit tests (Node, no Zotero) | `npm run test:unit`  | 195 / 195 pass (17 files)               |
| Build                        | `npm run build`      | `guideline-tracker.xpi`, manifest 1.0.0 |

What the unit tests cover:

- PubMed, Crossref and site parsing against stored responses.
- Classification and matching.
- Update status rules.
- Storage: atomic writes, corrupt-file recovery, migrations and concurrency.
- Scheduler policy.
- Dashboard model.
- Comparison engine (synthetic guideline pages, determinism, speed).
- Localization parity.
- License files.

They do not run Zotero.

The CI workflow (`.github/workflows/ci.yml`) runs lint, type check, unit tests, build and a Zotero start-up test (`test/startup.test.ts`) on every push.

## 2. Live source check

`node scripts/live-discovery.ts --samples=0`, run on 2026-11-30 from macOS. It used the real PubMed and the organization websites, read robots.txt, and kept to the rate limits.

**70 / 70 sources returned a complete result with no error:** 4,858 documents, of which 3,177 were classified as guidelines. Crossref was not part of this run.

**1.2.0 (child and adolescent psychiatry, NICE and WHO added), same day: 106 / 106 complete,** 5,360 documents, 3,627 guidelines. NICE and WHO (15 sources each, one per specialty) added about 210 and 185 guidelines. New sources: AACAP 20 documents / 16 guidelines, AAP 24 / 14, ESCAP 44 / 15, WFADHD 3 / 2, APA 6 / 6, TR consensus child and adolescent psychiatry 2 / 1. The table below is from the 1.0.0 run.

| Group | Source               | Documents | Guidelines | Result   |
| ----- | -------------------- | --------: | ---------: | -------- |
| INT   | AACE                 |       109 |         83 | complete |
| INT   | AAN                  |       141 |         48 | complete |
| INT   | AASLD                |        37 |         18 | complete |
| INT   | ACC/AHA              |       293 |        214 | complete |
| INT   | ACG                  |        64 |         56 | complete |
| INT   | ACP                  |        77 |         43 | complete |
| INT   | ACR                  |        74 |         46 | complete |
| INT   | ADA                  |       233 |        214 | complete |
| INT   | AGA                  |        21 |         17 | complete |
| INT   | AGS                  |        45 |         29 | complete |
| INT   | AHA ECC              |        69 |         65 | complete |
| INT   | AHA/ASA              |        41 |         28 | complete |
| INT   | ASCO                 |       177 |        157 | complete |
| INT   | ASH                  |        49 |         32 | complete |
| INT   | ATA                  |       191 |        109 | complete |
| INT   | ATS                  |        49 |         45 | complete |
| INT   | BSH                  |        56 |         51 | complete |
| INT   | BTS                  |        79 |         59 | complete |
| INT   | CHEST                |        71 |         55 | complete |
| INT   | EAACI                |       149 |        114 | complete |
| INT   | EAN                  |        33 |         25 | complete |
| INT   | EASD                 |        47 |         38 | complete |
| INT   | EASL                 |        65 |         50 | complete |
| INT   | ECCO                 |        46 |         38 | complete |
| INT   | EHA                  |        74 |         47 | complete |
| INT   | ELN                  |        33 |          8 | complete |
| INT   | ERC                  |        66 |         48 | complete |
| INT   | ERS                  |        38 |         20 | complete |
| INT   | ESC                  |       220 |         99 | complete |
| INT   | ESCMID               |        58 |         24 | complete |
| INT   | ESGE                 |       161 |        141 | complete |
| INT   | ESH                  |       123 |         90 | complete |
| INT   | ESICM                |        31 |         12 | complete |
| INT   | ESMO                 |        49 |         40 | complete |
| INT   | ESO                  |        55 |         47 | complete |
| INT   | ESPEN                |        89 |         60 | complete |
| INT   | ETA                  |        43 |         40 | complete |
| INT   | EULAR                |       178 |         70 | complete |
| INT   | Endocrine Society    |       129 |         84 | complete |
| INT   | EuGMS                |        11 |         10 | complete |
| INT   | GINA                 |        25 |         24 | complete |
| INT   | GOLD                 |        22 |         22 | complete |
| INT   | HRS                  |        63 |         57 | complete |
| INT   | IDSA                 |       123 |         80 | complete |
| INT   | IHS                  |        23 |         18 | complete |
| INT   | ILAE                 |        69 |         38 | complete |
| INT   | ISTH                 |       116 |         78 | complete |
| INT   | KDIGO                |       168 |         22 | complete |
| INT   | MDS                  |        34 |         14 | complete |
| INT   | SCCM                 |        65 |         54 | complete |
| INT   | SSC                  |       113 |         17 | complete |
| INT   | USPSTF               |       136 |        116 | complete |
| INT   | WAO                  |        35 |         27 | complete |
| TR    | EKMUD                |        13 |         12 | complete |
| TR    | HİDER                |        40 |         22 | complete |
| TR    | TEMD                 |        42 |         42 | complete |
| TR    | TGD                  |        27 |         16 | complete |
| TR    | THBH D.              |         5 |          5 | complete |
| TR    | THD                  |         8 |          5 | complete |
| TR    | TKAD                 |         3 |          2 | complete |
| TR    | TKD                  |        99 |         15 | complete |
| TR    | TLAR                 |         9 |          4 | complete |
| TR    | TR uzlaşı — Allerji  |         7 |          5 | complete |
| TR    | TR uzlaşı — Geriatri |         1 |          0 | complete |
| TR    | TR uzlaşı — Nöroloji |         4 |          2 | complete |
| TR    | TR uzlaşı — Onkoloji |        13 |          5 | complete |
| TR    | TRD                  |         5 |          3 | complete |
| TR    | TTD                  |         8 |          5 | complete |
| TR    | Türk Nefroloji D.    |        43 |         26 | complete |
| TR    | Türk Yoğun Bakım D.  |        23 |         15 | complete |

Notes:

- Turkish consensus geriatrics returned one document and no guideline. PubMed has very little from that field; this is a known gap, not an error.
- Counts change as sources publish. A user's catalog differs slightly because it keeps older documents and the user's own filter settings.
- 13 organizations are **link only**: CDC, NCCN, ERA, TİHUD, Ministry of Health, TTOD, AID, Akademik Geriatri D., Türk Geriatri D., TÜSAD, KLİMİK, TARD and Türk Nöroloji D. Reasons are in [CATALOG.md](CATALOG.md).

## 3. Critical test matrix (AGENTS.md §15)

| Scenario                      | Expected                               | Covered by                                                                                                                                                                                            |
| ----------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Same DOI found again          | No new record                          | `discovery.test.ts` "a second run does not duplicate…", "mergeDiscovered never merges different DOIs/PMIDs"; catalog marks items already in the library                                               |
| Different DOI, same guideline | Manual link candidate                  | `update.test.ts` "newer full version … is a review candidate without official evidence" (score ≤ 85, needs review)                                                                                    |
| Draft published               | Final version unchanged                | `classifier.test.ts` "drafts are never final…"; `update.test.ts` "status rules: draft…"                                                                                                               |
| Partial update                | Linked to its scope                    | `update.test.ts` "status rules: … focused update" → partial-update, the full edition is kept                                                                                                          |
| Executive summary             | Not a full revision                    | `update.test.ts` "status rules" ("summary is not a revision"); `classifier.test.ts`                                                                                                                   |
| Official page broken          | Provider error, unknown status         | `site.test.ts` "one failing listing page makes the result incomplete"; `discovery.test.ts` "provider failure is isolated…"; `update.test.ts` "failed catalog or Crossref check never reports current" |
| Network down / 429            | Data kept, limited retry               | `http.test.ts` (Retry-After, no retry on other 4xx); `discovery.test.ts` keeps the last successful check; `scheduler.test.ts` backoff                                                                 |
| PDF cannot be downloaded      | Metadata kept                          | Zotero-side (`pdfService.ts`): manual test 18                                                                                                                                                         |
| Item deleted / no permission  | Safe error, user review                | Zotero-side (`trackingService.ts`, `canEditItem`): manual test 8; the scheduler skips read-only stores (`scheduler.test.ts`)                                                                          |
| Broken JSON                   | Backup, no silent loss                 | `storage.test.ts` "corrupt file is copied aside…", "…without backup resets but keeps a copy"                                                                                                          |
| Plugin restarted              | Tracking kept                          | `storage.test.ts` "persists across restarts"; manual test 3                                                                                                                                           |
| Plugin uninstalled            | Library kept                           | `bootstrap.js` `uninstall()` does nothing; no code deletes items; manual test 48                                                                                                                      |
| AI gave a wrong quote         | Marked unverified                      | Not applicable: Phase 9 (AI) was dropped; there is no AI component                                                                                                                                    |
| Different patient groups      | Not treated as the same recommendation | `update.test.ts` hepatitis B/C and type 1/2 diabetes are different topics; the comparison never matches recommendations by population                                                                 |
| Two checks at once            | One job or controlled queue            | `update.test.ts` "two checks at once are refused"; `scheduler.test.ts` busy; `storage.test.ts` "concurrent adds are serialized"                                                                       |

## 4. Compatibility

| Zotero | Platform | Status                                                                                                                        |
| ------ | -------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 10.0.9 | macOS    | Used by the author with 0.2–0.8.2: catalog window, catalog update, adding guidelines, item menus, the drop-down fix in 0.8.2. |
| 10.0.9 | macOS    | **Not yet run:** dashboard (0.6), automatic checks (0.7), comparison and archive (0.8), keyboard changes (1.0).               |
| 8, 9   | any      | Allowed by the manifest (`strict_min_version` 8.0), not tested.                                                               |
| 10     | Linux    | CI only: the start-up test installs the plugin in Zotero and passes. Nothing else was run.                                    |
| 10     | Windows  | Not tested. Storage uses `PathUtils`/`IOUtils`; no hard-coded paths.                                                          |
| 11+    | any      | Not allowed (`strict_max_version` 10.*) until tested.                                                                         |

## 5. Accessibility (1.0.0)

- Everything clickable can be reached and used from the keyboard: specialty list, organization chips, dashboard tiles and rows, links, comparison filters and location links.
  - Dashboard rows: Enter or Space selects; ↑/↓ move.
  - Enter on the selected row shows the item in Zotero.
- After a click or key press, focus stays on the same element even though the window is redrawn.
- A visible focus ring is shown. Toggle buttons report `aria-pressed`.
- Search boxes, drop-downs and row checkboxes have accessible names.
- Colours come from the system (`Canvas`, `AccentColor`), so dark mode and high-contrast settings apply. Status is always written as text as well as coloured.
- Reduced-motion is respected.
- Checked in a browser harness with a script: row selection, arrow keys, focus kept and names present. Not yet checked in Zotero or with VoiceOver (manual tests 42–45).

## 6. Localization

- English and Turkish. Documentation has Turkish versions in `.tr.md` files.
- `locale.test.ts` checks that both have the same 293 messages with the same attributes and variables, and that keys used by the preferences pane and menus exist.
- It also checks keys that are built at run time (statuses, document kinds, filters…).

## 7. Release checklist

Before publishing:

1. Manual tests in [MANUAL-TESTS.md](MANUAL-TESTS.md) on a separate development profile. At least 15–23 (dashboard), 26–31 (automatic checks), 33–41 (comparison), 42–44 (keyboard) and 46–48 (install, upgrade, uninstall).
2. Fix what fails, as 1.0.1 and later. Never overwrite a built XPI.
3. Re-run the live source check and update section 2.

Publishing (GitHub):

1. Bump the version in `package.json`, write CHANGELOG.md and CHANGELOG.tr.md, commit and push to `main`.
2. Tag `v<version>` and push the tag.
   - The release workflow (`.github/workflows/release.yml`) builds the XPI and creates the GitHub release.
   - It also writes `update.json` to the fixed `release` tag, which is the `update_url` in the manifest.
3. Download the XPI from the release and install it in a clean profile (manual test 46).
4. Check that `https://github.com/digitalartificialint-cmd/zotero-guideline-tracker/releases/download/release/update.json` lists the new version.

The `main` branch is protected: it cannot be deleted or force-pushed, and pull requests cannot be merged until lint, build and test pass. The owner can still push directly.

Fixed after the first publication:

- **Add-on ID `guideline-tracker@example.org`.**
  - Zotero identifies the plugin by this ID; changing it later breaks updates for every user.
  - It is an identifier only. `example.org` is never contacted, and 0.x installations upgrade in place.
- **Update URL:** changing it later needs a release that still reads the old URL.
