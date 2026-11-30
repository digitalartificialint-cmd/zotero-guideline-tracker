# Geliştirme

Gereksinimler: Node.js (24 ile denendi), npm, Zotero 8 veya üstü (geliştirme Zotero 10.0.9 ile yapıldı).

```bash
npm ci
npm run build       # XPI: ../zotero-guideline-tracker-<sürüm>.xpi (aynı sürümün üzerine yazmaz; ZGT_OVERWRITE=1 ile yazar)
npm run test:unit   # Node birim testleri (Zotero gerektirmez)
npm run typecheck
npm run lint:check
npm start           # .env ile ayrı geliştirme profilinde Zotero başlatır (hot reload)
npm test            # Zotero içi açılış testi (test/) (.env ve geliştirme profili gerekir)
```

## Ayrı geliştirme profili (macOS)

1. Zotero'yu kapat. `/Applications/Zotero.app/Contents/MacOS/zotero -P` ile **GuidelineTrackerDev** profilini oluştur.
2. Bu profilde Zotero'yu aç; Ayarlar → Gelişmiş → Dosyalar ve Klasörler'den **ayrı bir veri dizini** seç (ör. `~/ZoteroDev`). Senkronizasyon hesabına giriş yapma.
3. `.env.example` → `.env` kopyala ve doldur:
   ```
   ZOTERO_PLUGIN_ZOTERO_BIN_PATH = /Applications/Zotero.app/Contents/MacOS/zotero
   ZOTERO_PLUGIN_PROFILE_PATH = /Users/<kullanıcı>/Library/Application Support/Zotero/Profiles/<xxxx>.GuidelineTrackerDev
   ZOTERO_PLUGIN_DATA_DIR = /Users/<kullanıcı>/ZoteroDev
   ```

## XPI'yı elle yükleme

1. `npm run build`.
2. Geliştirme profiliyle Zotero'yu aç: `/Applications/Zotero.app/Contents/MacOS/zotero -P GuidelineTrackerDev`.
3. Araçlar → Eklentiler → dişli → **Install Add-on From File…** → `.scaffold/build/guideline-tracker.xpi`.

## Canlı kaynak kontrolü

```bash
node scripts/live-discovery.ts [int.esc …] [--crossref] [--reasons] [--samples=N]
node scripts/live-updates.ts int.esc int.kdigo … [--pmc]
```

Gerçek PubMed/Crossref/kurum sitelerine istek atar (robots.txt'ye uyar, hız sınırlı). Birim testlerinin parçası değildir.

## Sürüm çıkarma

[RELEASE.md](RELEASE.md).
