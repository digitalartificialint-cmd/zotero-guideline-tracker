# Ürün gereksinimleri

**English:** [PRD.md](PRD.md)

Esas kaynak: [AGENTS.md](../AGENTS.md) §1, §4, §5, §15.

## Faz 1 kapsamı (v0.1.0)

| Gereksinim                                                               | Uygulama                                                                      |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Sağ tık menüsünden normal bir kaydı takibe alma / takipten çıkarma       | `src/zotero/menuManager.ts`, `src/services/trackingService.ts`                |
| Kütüphane kimliği, anahtar, başlık, DOI, PMID, tarih, URL'nin saklanması | `src/core/itemMetadata.ts`, `src/storage/*`                                   |
| Aynı kaydın iki kez takip edilmemesi                                     | `TrackingRepository.addTracked` (libraryId + itemKey), şemada tekrar denetimi |
| Yalnızca eklentiye ait etiket                                            | `src/zotero/itemManager.ts` (`ZGT:Tracked`)                                   |
| Takibi bırakmadan önce onay; kayıt asla silinmez                         | `untrackItem`                                                                 |
| Ayarların saklanması, zamanlayıcı yok                                    | `addon/prefs.js`, `addon/content/preferences.xhtml`                           |
| Yeniden başlatmadan sonra korunma                                        | Zotero veri dizinindeki `tracker.json`                                        |

Faz 1 kapsamı dışında: ağ sağlayıcıları, site okuma, zamanlama, PDF indirme, karşılaştırma, yapay zekâ.
