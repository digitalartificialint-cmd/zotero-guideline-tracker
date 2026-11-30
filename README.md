# Guideline Tracker for Zotero

**Türkçe:** [README.tr.md](README.tr.md) — all documents also have Turkish versions (`.tr.md`).

A Zotero plugin for clinicians and researchers. It finds clinical practice guidelines, tracks new editions of the ones in your library, keeps old editions, and shows where two editions of a guideline differ.

It does not interpret guidelines or give clinical advice. Every finding links back to its source, and nothing in your library is replaced or deleted without your confirmation.

Version 1.2.0 · Interface in English and Turkish · Free for noncommercial use ([license](#license))

## What it does

- **Guideline catalog** (Tools → Guideline Catalog…):
  - Specialties: internal medicine and its subspecialties, cardiology, pulmonology, infectious diseases, intensive care, neurology, and child and adolescent psychiatry.
  - 106 sources read automatically from PubMed and from organizations' public websites:
    - 58 international organizations, such as ESC, ACC/AHA, ADA, KDIGO, IDSA, ERS, ATS, GOLD, GINA, AACAP and AAP;
    - NICE and WHO guidelines, for every specialty (30 sources, read through PubMed's NCBI Bookshelf records);
    - 13 Turkish medical societies;
    - 5 Turkish consensus sources.
  - 13 more organizations (CDC, NCCN, ERA, some Turkish societies) are listed as links only; see [docs/CATALOG.md](docs/CATALOG.md).
  - Browse by specialty, organization and document type (full guideline, focused update, executive summary, consensus, draft, correction…).
  - Selected guidelines go to your library, with the full-text PDF where one is legally available.
- **Update tracking:**
  - Right-click an item → Track as Guideline.
  - The plugin looks for newer editions, corrections and retractions, and shows each candidate with its evidence and a score.
  - You accept or reject each candidate.
  - A draft or a focused update never replaces a full edition. A failed check is shown as "Unknown", never as "Current".
- **Guideline Dashboard** (Tools → Guideline Dashboard…):
  - Every tracked guideline with its status, pending candidates, version history and the state of each source.
- **Automatic checks** (off by default):
  - Every 6, 12 or 24 hours or weekly, only while Zotero is open.
  - Each finding is notified once.
- **Version comparison:**
  - Select two editions → right-click → Compare Guideline Versions.
  - Shows changed paragraphs word by word, changed numbers and units, and changed recommendation grades. Every change has a page link into the PDF.
  - Review marks are saved, and the comparison can be exported as Markdown or JSON.
  - Text found in only one edition is labelled "not matched". It is never labelled "removed": it may have moved or been rewritten.
  - Grades are compared only within the same organization's grading system.
- **Archive:**
  - Link the editions of a guideline as related items.
  - Add replaced editions to an "Archived Guidelines" collection. They stay in their other collections as well.

## Compatibility

| Zotero                                                           | Platform | Status                                                                                                                                                                                                                            |
| ---------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 10.0.9                                                           | macOS    | Used by the author: catalog, catalog update, adding guidelines, item menus. The dashboard, automatic checks and comparison have automated tests but have not yet been run inside Zotero (see [docs/RELEASE.md](docs/RELEASE.md)). |
| 8, 9                                                             | any      | Installable (the plugin needs Zotero 8 APIs) but **not tested**.                                                                                                                                                                  |
| 10                                                               | Linux    | The plugin starts in Zotero in CI (automated start-up test); nothing else tested.                                                                                                                                                 |
| 10                                                               | Windows  | Installable but **not tested**. File paths use Zotero's cross-platform APIs.                                                                                                                                                      |
| Zotero 11 and later are not allowed until they have been tested. |

## Install

1. Download `guideline-tracker.xpi` from the [Releases](https://github.com/digitalartificialint-cmd/zotero-guideline-tracker/releases) page. In Firefox, right-click the link → Save Link As…, otherwise Firefox tries to install it.
2. In Zotero: Tools → Plugins → gear icon → Install Plugin From File… → choose the file.
3. Restart Zotero if asked. Later versions are offered through Zotero's normal plugin updates.

## Getting started

1. Tools → **Guideline Catalog…** → **Update catalog**. The first run takes a few minutes.
2. Choose a specialty and an organization, tick the guidelines you want, and click **Add to Zotero**. Added items are tracked automatically and tagged `ZGT:Tracked`.
3. Tools → **Guideline Dashboard…** → **Check all** finds newer editions. Open a guideline to see its candidates and accept or reject them.
4. Optional: Settings → Guideline Tracker → turn on automatic checks.
5. To compare two editions, both need a PDF. Select both → right-click → **Compare Guideline Versions**.

## Network and privacy

The plugin contacts only:

- **NCBI** (PubMed E-utilities, PMC Open Access, PMC ID converter): search terms and PubMed IDs.
- **Crossref**: DOIs, to read update and retraction notices.
- **Organization websites** listed in [docs/CATALOG.md](docs/CATALOG.md): public guideline list pages and PDFs. robots.txt is read and obeyed; there are no logins and no paywalls.
- Zotero's own **Find Available PDF**, which uses the resolvers you have set in Zotero.

What it sends:

- Requests go through Zotero's own HTTP stack with Zotero's usual browser identification. NCBI requests also carry the plugin's name (`tool=zotero-guideline-tracker`).
- Your **contact email** and **NCBI API key** are sent to NCBI and Crossref only if you enter them in Settings. Both are optional. The API key is never written to logs.
- No library contents, notes or PDFs are sent anywhere.
- Comparison reads PDF text on your computer with Zotero's own PDF reader.
- There is no AI component and no analytics.

## Copyright

- The plugin contains no guideline text. The catalog holds bibliographic data only: title, date, DOI/PMID and link.
- PDFs are downloaded only where the publisher or organization makes them freely available, or through your own institutional access, and only into your own library for personal use.
- Their copyright belongs to the publisher or organization. Sharing them in public groups, on websites or by bulk email may infringe it, so check the document's license first.
- The plugin follows robots.txt but cannot check each website's terms of use.
- Organization names identify sources only; the plugin is not affiliated with any organization.

## Your data

- **Storage:** tracking data is stored in `<Zotero data directory>/guideline-tracker/tracker.json`.
  - Writes are atomic, and the previous version is kept as `tracker.json.bak`.
  - A damaged file is set aside (`tracker.json.corrupt-…`) and the backup is restored.
  - A file written by a newer version of the plugin is never overwritten.
- **Sync:** this file is **not** synced between computers by Zotero sync. Library items, tags and collections are synced as usual.
- **Uninstall:** removing the plugin leaves your library unchanged. Items, PDFs, collections and `ZGT:*` tags stay.
  - To remove the tags, delete them in Zotero's tag selector.
  - To remove the tracking data, delete the `guideline-tracker` folder in the Zotero data directory.

## Limitations

- **Matching:** whether a newer document is a new edition is decided by rules (organization, topic, document type, title, official links), not by a person.
  - Without an official link (Crossref update relation), a candidate always needs your review.
  - NICE and WHO may update a guideline in place: the new version usually keeps the same PubMed record with a new date, so it may not be shown as a new edition. Check the NICE page for its last update.
- **Sources:** some societies' websites cannot be read automatically. They are behind a login, load their list with JavaScript, or are closed by robots.txt. These are listed as "link only"; see [docs/CATALOG.md](docs/CATALOG.md).
- **Comparison:**
  - Tables are compared as lines of text.
  - Scanned PDFs without a text layer cannot be compared; the plugin says so.
  - Grade detection covers the common systems (ESC, ACC/AHA, GRADE, Turkish class/level) and may miss unusual notations.
  - Recommendations are not matched by population, intervention and outcome.
- **Timing:** checks run only while Zotero is open.

## Documentation

- [CHANGELOG.md](CHANGELOG.md): changes by version.
- [docs/CATALOG.md](docs/CATALOG.md): organizations and sources.
- [docs/RELEASE.md](docs/RELEASE.md): test report and release checklist.
- [docs/MANUAL-TESTS.md](docs/MANUAL-TESTS.md): manual test list (Turkish).
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): building, development profile, tests (Turkish).
- [AGENTS.md](AGENTS.md): full specification (Turkish).
- [TASKS.md](TASKS.md): implementation status.

## License

**PolyForm Noncommercial License 1.0.0** ([LICENSE](LICENSE)), from version 1.1.0.

- **Allowed:**
  - Personal use: study, research, hobby.
  - Use by noncommercial organizations: universities and other educational institutions, public research bodies, public health and safety organizations, charities and government institutions, whatever their funding.
  - Changing the plugin and sharing it, for these purposes, with the license and the `Required Notice:` line kept.
- **Not allowed:** any commercial use. This covers selling the plugin or a modified version, putting it into a paid product or service, and use by companies or for-profit organizations, including private hospitals and clinics.
- **Commercial use:** needs a separate written license from the copyright holder; ask in [Issues](https://github.com/digitalartificialint-cmd/zotero-guideline-tracker/issues).
- **Earlier versions:** versions up to and including **1.0.0** were released under AGPL-3.0-or-later. Those copies stay under that license.
- **Bundled code:** the plugin bundles [zotero-plugin-toolkit](https://github.com/windingwind/zotero-plugin-toolkit) (MIT), which keeps its own license; see [addon/THIRD-PARTY-NOTICES.txt](addon/THIRD-PARTY-NOTICES.txt).
- **Build tools:** [zotero-plugin-scaffold](https://github.com/zotero-plugin-dev/zotero-plugin-scaffold) is used only to build the plugin and is not part of it.

This is not legal advice.
