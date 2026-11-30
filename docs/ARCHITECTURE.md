# Architecture (as built in v0.3.0)

**Türkçe:** [ARCHITECTURE.tr.md](ARCHITECTURE.tr.md)

Target design: [AGENTS.md](../AGENTS.md) §6. Written for v0.3.0; later modules (`src/compare/`, `src/core/matcher.ts`, `src/core/schedule.ts`, `src/services/scheduler*.ts`, `src/ui/dashboard*.ts`) are described in [TASKS.md](../TASKS.md).

> Since 1.1.0 the template lifecycle (`index.ts`, `addon.ts`, `hooks.ts`, `utils/`) is replaced by `src/main.ts`, `src/lifecycle.ts` and `src/platform/`.

```text
src/
  index.ts, addon.ts, hooks.ts     template lifecycle; hooks only dispatch
  core/models.ts                   domain types (AGENTS.md §7) + StoreData
  core/normalizer.ts               DOI / PMID / Extra-field parsing (pure)
  core/itemMetadata.ts             eligibility + TrackedItem building (pure, ItemLike)
  core/classifier.ts               guideline vs related, kind, status (heuristic)
  core/dedup.ts                    merge by identical PMID/DOI only
  catalog/types.ts, catalogData.ts specialties, INT/TR organizations, PubMed config
  catalog/catalog.ts               validation and lookups
  net/http.ts                      timeout, rate limit, retry, Retry-After, cache
  providers/pubmed.ts              ESearch/ESummary (POST), JSON parsing
  providers/crossref.ts            work lookup, update relations
  services/discoveryService.ts     per-organization discovery run (pure)
  services/catalogService.ts       Zotero wiring, prefs, progress window
  zotero/httpTransport.ts          HttpTransport on Zotero.HTTP.request
  zotero/libraryIndex.ts           DOI/PMID → item index of My Library (read-only)
  services/importService.ts        Zotero.Translate.Search import + optional PDF
  ui/catalogModel.ts               filtering/counting/sorting (pure, tested)
  ui/catalogWindow.ts              catalog window DOM (addon/content/catalog.xhtml)
  storage/migrations.ts            schema version, validation, migrations (pure)
  storage/jsonStorage.ts           load/save via FileSystem interface; recovery
  storage/repository.ts            in-memory state, single-writer queue, rollback
  services/trackingService.ts      track/untrack flow, user messages
  services/notificationService.ts  progress-window notifications
  zotero/ioAdapter.ts              FileSystem on IOUtils; data dir path
  zotero/itemManager.ts            plugin tag add/remove, edit-permission check
  zotero/menuManager.ts            item context menu registration/cleanup
  modules/preferenceScript.ts      interval menulist binding
tests/unit/                        Node tests (node --test, type stripping)
tests/fixtures/                    real PubMed/Crossref responses (2026-11-30)
scripts/live-discovery.ts          live PubMed check from Node (dev only)
test/                              template's in-Zotero tests (zotero-plugin test)
```

## Rules kept

- Pure modules (`core/`, `storage/`) import each other with `.ts` extensions and use only erasable TypeScript so Node can run them directly; they never touch `Zotero`.
- Zotero access is confined to `zotero/`, `services/`, `hooks.ts`.
- Track flow: validate → persist JSON → add tag. Untrack: confirm → persist → remove tag. A tag failure never loses the tracking record.
- Writes: validated before writing, IOUtils `tmpPath` + `backupFile`, serialized; memory rolls back if a write fails.
- Shutdown: menus unregistered, toolkit cleaned, pending writes flushed.
- Network: NCBI requests are POSTed (API key only in the body; Zotero logs URLs, bodies are not logged). Zotero's own 5xx retry is off; HttpClient owns retries.
- Discovery saves after each organization, so a crash or cancel keeps finished organizations.
