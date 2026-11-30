# Product requirements

**Türkçe:** [PRD.tr.md](PRD.tr.md)

Source of truth: [AGENTS.md](../AGENTS.md) §1, §4, §5, §15.

## Phase 1 scope (v0.1.0)

| Requirement                                          | Implementation                                                                |
| ---------------------------------------------------- | ----------------------------------------------------------------------------- |
| Track / untrack a regular item from the context menu | `src/zotero/menuManager.ts`, `src/services/trackingService.ts`                |
| Persist library ID, key, title, DOI, PMID, date, URL | `src/core/itemMetadata.ts`, `src/storage/*`                                   |
| No duplicate tracking                                | `TrackingRepository.addTracked` (libraryId + itemKey), schema duplicate check |
| Plugin-owned tag only                                | `src/zotero/itemManager.ts` (`ZGT:Tracked`)                                   |
| Confirmation before untracking; item never deleted   | `untrackItem`                                                                 |
| Preferences stored, no scheduler                     | `addon/prefs.js`, `addon/content/preferences.xhtml`                           |
| Survives restart                                     | `tracker.json` in the Zotero data directory                                   |

Out of scope for Phase 1: network providers, scraping, scheduling, PDF download, comparison, AI.
