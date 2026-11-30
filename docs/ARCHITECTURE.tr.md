# Mimari (v0.3.0'daki hâliyle)

**English:** [ARCHITECTURE.md](ARCHITECTURE.md)

Hedef tasarım: [AGENTS.md](../AGENTS.md) §6. Bu belge v0.3.0'da yazıldı. Sonraki fazların modülleri `src/compare/`, `src/core/matcher.ts`, `src/core/schedule.ts`, `src/services/scheduler*.ts` ve `src/ui/dashboard*.ts`; [TASKS.tr.md](../TASKS.tr.md)'de anlatılıyor.

> 1.1.0'dan beri şablon yaşam döngüsünün (`index.ts`, `addon.ts`, `hooks.ts`, `utils/`) yerini `src/main.ts`, `src/lifecycle.ts` ve `src/platform/` aldı.

```text
src/
  index.ts, addon.ts, hooks.ts     şablon yaşam döngüsü; hooks yalnızca yönlendirir
  core/models.ts                   alan türleri (AGENTS.md §7) + StoreData
  core/normalizer.ts               DOI / PMID / Extra alanı ayrıştırma (saf)
  core/itemMetadata.ts             uygunluk + TrackedItem oluşturma (saf, ItemLike)
  core/classifier.ts               kılavuz mu ilgili mi, tür, durum (kurala dayalı)
  core/dedup.ts                    yalnızca aynı PMID/DOI ile birleştirme
  catalog/types.ts, catalogData.ts branşlar, INT/TR kuruluşları, PubMed ayarları
  catalog/catalog.ts               doğrulama ve aramalar
  net/http.ts                      zaman aşımı, hız sınırı, yeniden deneme, Retry-After, önbellek
  providers/pubmed.ts              ESearch/ESummary (POST), JSON ayrıştırma
  providers/crossref.ts            kayıt sorgusu, güncelleme ilişkileri
  services/discoveryService.ts     kuruluş başına keşif çalışması (saf)
  services/catalogService.ts       Zotero bağlantısı, ayarlar, ilerleme penceresi
  zotero/httpTransport.ts          Zotero.HTTP.request üzerinde HttpTransport
  zotero/libraryIndex.ts           Kütüphanem için DOI/PMID → kayıt dizini (salt okunur)
  services/importService.ts        Zotero.Translate.Search ile ekleme + isteğe bağlı PDF
  ui/catalogModel.ts               süzme/sayma/sıralama (saf, testli)
  ui/catalogWindow.ts              katalog penceresi DOM'u (addon/content/catalog.xhtml)
  storage/migrations.ts            şema sürümü, doğrulama, taşımalar (saf)
  storage/jsonStorage.ts           FileSystem arayüzüyle yükleme/kaydetme; kurtarma
  storage/repository.ts            bellek içi durum, tek yazıcı kuyruğu, geri alma
  services/trackingService.ts      takip etme/bırakma akışı, kullanıcı iletileri
  services/notificationService.ts  ilerleme penceresi bildirimleri
  zotero/ioAdapter.ts              IOUtils üzerinde FileSystem; veri dizini yolu
  zotero/itemManager.ts            eklenti etiketi ekleme/kaldırma, düzenleme izni denetimi
  zotero/menuManager.ts            kayıt sağ tık menüsünün kaydı/temizliği
  modules/preferenceScript.ts      aralık açılır listesinin bağlanması
tests/unit/                        Node testleri (node --test, tür silme)
tests/fixtures/                    gerçek PubMed/Crossref yanıtları (2026-11-30)
scripts/live-discovery.ts          Node'dan canlı PubMed kontrolü (yalnızca geliştirme)
test/                              şablonun Zotero içi testleri (zotero-plugin test)
```

## Uyulan kurallar

- **Saf modüller** (`core/`, `storage/`):
  - Birbirlerini `.ts` uzantısıyla içe aktarır ve yalnızca silinebilir TypeScript kullanır; böylece Node onları doğrudan çalıştırabilir.
  - `Zotero`'ya hiç dokunmaz.
- **Zotero erişimi** yalnızca `zotero/`, `services/` ve `hooks.ts` içindedir.
- **Takip akışı:**
  - Takibe alma: doğrula → JSON'a yaz → etiket ekle.
  - Takibi bırakma: onayla → yaz → etiketi kaldır.
  - Etiket hatası takip kaydını asla kaybettirmez.
- **Yazma:**
  - Yazmadan önce doğrulanır; IOUtils `tmpPath` + `backupFile` kullanılır.
  - Yazmalar sıraya konur; yazma başarısız olursa bellek eski hâline döner.
- **Kapanış:** menüler kaldırılır, toolkit temizlenir, bekleyen yazmalar tamamlanır.
- **Ağ:**
  - NCBI istekleri POST ile gider. API anahtarı yalnızca gövdededir; Zotero URL'leri günlüğe yazar, gövdeleri yazmaz.
  - Zotero'nun kendi 5xx yeniden denemesi kapalıdır; yeniden denemeleri HttpClient yönetir.
- **Keşif:** her kuruluştan sonra kaydedilir; çökme veya iptalde bitmiş kuruluşlar korunur.
