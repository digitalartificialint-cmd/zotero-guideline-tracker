# Sürüm 1.0.0 — test raporu ve kontrol listesi

**English:** [RELEASE.md](RELEASE.md)

**Lisans:** 1.1.0'dan itibaren PolyForm Noncommercial 1.0.0 (1.0.0: AGPL-3.0-or-later).

**Durum:** 1.0.0, 2026-11-30'da [v1.0.0](https://github.com/digitalartificialint-cmd/zotero-guideline-tracker/releases/tag/v1.0.0) olarak yayımlandı.

- Sürümdeki XPI yerel derlemeyle karşılaştırıldı (aynı SHA-512).
- `release` etiketindeki `update.json` 1.0.0'ı gösteriyor.
- §7'deki elle testler yayından önce yapılmadı; orada bulunan sorunlar 1.0.x'te düzeltilir.

## 1. Otomatik kontroller

| Kontrol                           | Komut                | Sonuç                                   |
| --------------------------------- | -------------------- | --------------------------------------- |
| Biçim ve kod denetimi             | `npm run lint:check` | temiz                                   |
| Tür denetimi                      | `npm run typecheck`  | temiz                                   |
| Birim testleri (Node, Zotero'suz) | `npm run test:unit`  | 195 / 195 geçti (17 dosya)              |
| Derleme                           | `npm run build`      | `guideline-tracker.xpi`, manifest 1.0.0 |

Birim testlerinin kapsadıkları:

- Saklanmış yanıtlara karşı PubMed, Crossref ve site ayrıştırma.
- Sınıflandırma ve eşleştirme.
- Güncelleme durumu kuralları.
- Depolama: atomik yazma, bozuk dosya kurtarma, taşımalar, eşzamanlılık.
- Zamanlayıcı politikası.
- Panel modeli.
- Karşılaştırma motoru: örnek kılavuz sayfaları, belirlenimcilik, hız.
- Yerelleştirme eşliği.
- Lisans dosyaları.

Bu testler Zotero'yu çalıştırmaz.

GitHub'daki CI iş akışı (`.github/workflows/ci.yml`) her gönderimde şunları çalıştırır: kod denetimi, tür denetimi, birim testleri, derleme ve Zotero açılış testi (`test/startup.test.ts`).

## 2. Canlı kaynak kontrolü

`node scripts/live-discovery.ts --samples=0`, 2026-11-30'da macOS'tan çalıştırıldı. Gerçek PubMed'e ve kuruluş sitelerine gitti; robots.txt okundu, hız sınırlarına uyuldu.

**70 kaynağın 70'i hatasız ve tam sonuç verdi:** 4.858 belge; bunların 3.177'si kılavuz olarak sınıflandı. Crossref bu çalışmaya dahil değildi.

**1.2.0 (çocuk ve ergen psikiyatrisi, NICE ve WHO eklendi), aynı gün: 106 kaynağın 106'sı tam,** 5.360 belge, 3.627 kılavuz. NICE ve WHO (her biri her branş için bir kaynak, 15'er kaynak) yaklaşık 210 ve 185 kılavuz ekledi. Yeni kaynaklar: AACAP 20 belge / 16 kılavuz, AAP 24 / 14, ESCAP 44 / 15, WFADHD 3 / 2, APA 6 / 6, TR uzlaşı çocuk ve ergen psikiyatrisi 2 / 1. Aşağıdaki tablo 1.0.0 çalışmasından.

| Grup | Kaynak               | Belge | Kılavuz | Sonuç |
| ---- | -------------------- | ----: | ------: | ----- |
| INT  | AACE                 |   109 |      83 | tam   |
| INT  | AAN                  |   141 |      48 | tam   |
| INT  | AASLD                |    37 |      18 | tam   |
| INT  | ACC/AHA              |   293 |     214 | tam   |
| INT  | ACG                  |    64 |      56 | tam   |
| INT  | ACP                  |    77 |      43 | tam   |
| INT  | ACR                  |    74 |      46 | tam   |
| INT  | ADA                  |   233 |     214 | tam   |
| INT  | AGA                  |    21 |      17 | tam   |
| INT  | AGS                  |    45 |      29 | tam   |
| INT  | AHA ECC              |    69 |      65 | tam   |
| INT  | AHA/ASA              |    41 |      28 | tam   |
| INT  | ASCO                 |   177 |     157 | tam   |
| INT  | ASH                  |    49 |      32 | tam   |
| INT  | ATA                  |   191 |     109 | tam   |
| INT  | ATS                  |    49 |      45 | tam   |
| INT  | BSH                  |    56 |      51 | tam   |
| INT  | BTS                  |    79 |      59 | tam   |
| INT  | CHEST                |    71 |      55 | tam   |
| INT  | EAACI                |   149 |     114 | tam   |
| INT  | EAN                  |    33 |      25 | tam   |
| INT  | EASD                 |    47 |      38 | tam   |
| INT  | EASL                 |    65 |      50 | tam   |
| INT  | ECCO                 |    46 |      38 | tam   |
| INT  | EHA                  |    74 |      47 | tam   |
| INT  | ELN                  |    33 |       8 | tam   |
| INT  | ERC                  |    66 |      48 | tam   |
| INT  | ERS                  |    38 |      20 | tam   |
| INT  | ESC                  |   220 |      99 | tam   |
| INT  | ESCMID               |    58 |      24 | tam   |
| INT  | ESGE                 |   161 |     141 | tam   |
| INT  | ESH                  |   123 |      90 | tam   |
| INT  | ESICM                |    31 |      12 | tam   |
| INT  | ESMO                 |    49 |      40 | tam   |
| INT  | ESO                  |    55 |      47 | tam   |
| INT  | ESPEN                |    89 |      60 | tam   |
| INT  | ETA                  |    43 |      40 | tam   |
| INT  | EULAR                |   178 |      70 | tam   |
| INT  | Endocrine Society    |   129 |      84 | tam   |
| INT  | EuGMS                |    11 |      10 | tam   |
| INT  | GINA                 |    25 |      24 | tam   |
| INT  | GOLD                 |    22 |      22 | tam   |
| INT  | HRS                  |    63 |      57 | tam   |
| INT  | IDSA                 |   123 |      80 | tam   |
| INT  | IHS                  |    23 |      18 | tam   |
| INT  | ILAE                 |    69 |      38 | tam   |
| INT  | ISTH                 |   116 |      78 | tam   |
| INT  | KDIGO                |   168 |      22 | tam   |
| INT  | MDS                  |    34 |      14 | tam   |
| INT  | SCCM                 |    65 |      54 | tam   |
| INT  | SSC                  |   113 |      17 | tam   |
| INT  | USPSTF               |   136 |     116 | tam   |
| INT  | WAO                  |    35 |      27 | tam   |
| TR   | EKMUD                |    13 |      12 | tam   |
| TR   | HİDER                |    40 |      22 | tam   |
| TR   | TEMD                 |    42 |      42 | tam   |
| TR   | TGD                  |    27 |      16 | tam   |
| TR   | THBH D.              |     5 |       5 | tam   |
| TR   | THD                  |     8 |       5 | tam   |
| TR   | TKAD                 |     3 |       2 | tam   |
| TR   | TKD                  |    99 |      15 | tam   |
| TR   | TLAR                 |     9 |       4 | tam   |
| TR   | TR uzlaşı — Allerji  |     7 |       5 | tam   |
| TR   | TR uzlaşı — Geriatri |     1 |       0 | tam   |
| TR   | TR uzlaşı — Nöroloji |     4 |       2 | tam   |
| TR   | TR uzlaşı — Onkoloji |    13 |       5 | tam   |
| TR   | TRD                  |     5 |       3 | tam   |
| TR   | TTD                  |     8 |       5 | tam   |
| TR   | Türk Nefroloji D.    |    43 |      26 | tam   |
| TR   | Türk Yoğun Bakım D.  |    23 |      15 | tam   |

Notlar:

- **TR uzlaşı — geriatri:** bir belge döndü, kılavuz yok. PubMed'de bu alanda çok az yayın var; bu bilinen bir eksik, hata değil.
- **Sayılar değişir:** kaynaklar yeni yayın çıkardıkça sayılar değişir. Kullanıcının kataloğu biraz farklı olabilir; çünkü eski belgeleri ve kullanıcının filtre ayarlarını korur.
- **Yalnızca bağlantı olan 13 kuruluş:** CDC, NCCN, ERA, TİHUD, Sağlık Bakanlığı, TTOD, AID, Akademik Geriatri D., Türk Geriatri D., TÜSAD, KLİMİK, TARD, Türk Nöroloji D. Nedenleri [CATALOG.md](CATALOG.md)'de.

## 3. Kritik test matrisi (AGENTS.md §15)

| Senaryo                        | Beklenen                             | Nerede sınanıyor                                                                                                                                                                                      |
| ------------------------------ | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aynı DOI tekrar bulundu        | Yeni kayıt yok                       | `discovery.test.ts` "a second run does not duplicate…", "mergeDiscovered never merges different DOIs/PMIDs"; katalog kütüphanede olanları işaretler                                                   |
| Farklı DOI, aynı kılavuz       | Elle ilişkilendirme adayı            | `update.test.ts` "newer full version … is a review candidate without official evidence" (puan ≤ 85, inceleme gerekir)                                                                                 |
| Taslak yayımlandı              | Nihai sürüm değişmez                 | `classifier.test.ts` "drafts are never final…"; `update.test.ts` "status rules: draft…"                                                                                                               |
| Kısmi güncelleme               | Kapsamıyla ilişkilendirilir          | `update.test.ts` "status rules: … focused update" → kısmi güncelleme, tam baskı korunur                                                                                                               |
| Yönetici özeti                 | Tam revizyon sayılmaz                | `update.test.ts` "status rules" ("summary is not a revision"); `classifier.test.ts`                                                                                                                   |
| Resmî sayfa bozuldu            | Sağlayıcı hatası, bilinmeyen durum   | `site.test.ts` "one failing listing page makes the result incomplete"; `discovery.test.ts` "provider failure is isolated…"; `update.test.ts` "failed catalog or Crossref check never reports current" |
| Ağ kesildi / 429               | Veri korunur, sınırlı yeniden deneme | `http.test.ts` (Retry-After, diğer 4xx'te yeniden deneme yok); `discovery.test.ts` son başarılı kontrolü korur; `scheduler.test.ts` bekleme süreleri                                                  |
| PDF indirilemiyor              | Künye korunur                        | Zotero tarafında (`pdfService.ts`): elle test 18                                                                                                                                                      |
| Kayıt silindi / yetki yok      | Güvenli hata, kullanıcı incelemesi   | Zotero tarafında (`trackingService.ts`, `canEditItem`): elle test 8; zamanlayıcı salt okunur depoda çalışmaz (`scheduler.test.ts`)                                                                    |
| Bozuk JSON                     | Yedek, sessiz veri kaybı yok         | `storage.test.ts` "corrupt file is copied aside…", "…without backup resets but keeps a copy"                                                                                                          |
| Eklenti yeniden başlatıldı     | Takip korunur                        | `storage.test.ts` "persists across restarts"; elle test 3                                                                                                                                             |
| Eklenti kaldırıldı             | Kütüphane korunur                    | `bootstrap.js` `uninstall()` hiçbir şey yapmaz; kayıt silen kod yok; elle test 48                                                                                                                     |
| Yapay zekâ yanlış alıntı verdi | Doğrulanmamış işaretlenir            | Geçersiz: Faz 9 (yapay zekâ) iptal edildi; yapay zekâ bileşeni yok                                                                                                                                    |
| Farklı hasta grupları          | Aynı öneri sayılmaz                  | `update.test.ts` hepatit B/C ve tip 1/2 diyabet farklı konulardır; karşılaştırma önerileri hasta grubuna göre eşleştirmez                                                                             |
| İki kontrol çakıştı            | Tek iş veya denetimli kuyruk         | `update.test.ts` "two checks at once are refused"; `scheduler.test.ts` meşgul; `storage.test.ts` "concurrent adds are serialized"                                                                     |

Test adları koddaki İngilizce adlarıyla bırakıldı; arandığında bulunabilsinler diye.

## 4. Uyumluluk

| Zotero | Platform | Durum                                                                                                                                            |
| ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 10.0.9 | macOS    | Geliştirici 0.2–0.8.2 ile kullandı: katalog penceresi, katalog güncelleme, kılavuz ekleme, sağ tık menüleri, 0.8.2'deki açılır liste düzeltmesi. |
| 10.0.9 | macOS    | **Henüz çalıştırılmadı:** Kılavuz Paneli (0.6), otomatik kontrol (0.7), karşılaştırma ve arşiv (0.8), klavye değişiklikleri (1.0).               |
| 8, 9   | hepsi    | Manifest izin veriyor (`strict_min_version` 8.0); denenmedi.                                                                                     |
| 10     | Linux    | Yalnızca CI: açılış testi eklentiyi Zotero'ya kurar ve geçer. Başka bir şey çalıştırılmadı.                                                      |
| 10     | Windows  | Denenmedi. Depolama `PathUtils`/`IOUtils` kullanır; sabit yazılmış yol yok.                                                                      |
| 11+    | hepsi    | Denenene kadar izin yok (`strict_max_version` 10.*).                                                                                             |

## 5. Erişilebilirlik (1.0.0)

- **Klavye:** tıklanabilen her şeye klavyeyle ulaşılıp kullanılabilir: branş listesi, kuruluş çipleri, panel kutuları ve satırları, bağlantılar, karşılaştırma filtreleri, konum bağlantıları.
  - Panel satırlarında Enter veya Boşluk seçer, ↑/↓ taşır.
  - Seçili satırda Enter kaydı Zotero'da gösterir.
- **Odak:** pencere yeniden çizilse de tıklamadan veya tuştan sonra odak aynı öğede kalır. Odak çerçevesi görünür.
- **Ekran okuyucu:** aç/kapa düğmeleri `aria-pressed` bildirir. Arama kutularının, açılır listelerin ve satır kutucuklarının erişilebilir adları var.
- **Renk ve hareket:**
  - Renkler sistemden gelir (`Canvas`, `AccentColor`); bu sayede karanlık mod ve yüksek kontrast ayarları geçerli olur.
  - Durum her zaman renkle birlikte yazıyla da gösterilir.
  - Hareket azaltma ayarına uyulur.
- **Nasıl denendi:** tarayıcı ortamında bir betikle; satır seçimi, ok tuşları, korunan odak ve adlar denetlendi. Zotero içinde ve VoiceOver ile henüz denenmedi (elle test 42–45).

## 6. Yerelleştirme

- Arayüz İngilizce ve Türkçe.
- `locale.test.ts` şunları denetler:
  - iki dilde aynı 293 metnin aynı öznitelik ve değişkenlerle bulunması;
  - ayarlar sayfası ve menülerin kullandığı anahtarların var olması;
  - çalışma anında oluşturulan anahtarlar (durumlar, belge türleri, filtreler…).
- Kullanıcı ve geliştirici belgelerinin Türkçeleri `.tr.md` dosyalarındadır.

## 7. Yayın kontrol listesi

Her yayından önce:

1. [MANUAL-TESTS.md](MANUAL-TESTS.md)'deki elle testler, ayrı bir geliştirme profilinde yapılır. En azından şunlar:
   - 15–23: Kılavuz Paneli
   - 26–31: otomatik kontrol
   - 33–41: karşılaştırma
   - 42–44: klavye
   - 46–48: kurulum, yükseltme, kaldırma
2. Bozuk çıkanlar 1.0.1 ve sonrası olarak düzeltilir. Derlenmiş bir XPI'nın üzerine asla yazılmaz.
3. Canlı kaynak kontrolü yeniden çalıştırılır ve §2 güncellenir.

Yayımlama (GitHub):

1. `package.json`'daki sürümü artırın, CHANGELOG ve CHANGELOG.tr.md'ye yazın, commit edip `main`'e gönderin.
2. `v<sürüm>` etiketini atıp gönderin.
   - Yayın iş akışı (`.github/workflows/release.yml`) XPI'yı derler ve GitHub sürümünü oluşturur.
   - Ayrıca manifest'teki `update_url` olan sabit `release` etiketine `update.json` yazar.
3. Sürümdeki XPI'yı indirip temiz bir profile kurun (elle test 46).
4. `https://github.com/digitalartificialint-cmd/zotero-guideline-tracker/releases/download/release/update.json` dosyasının yeni sürümü gösterdiğini kontrol edin.

`main` dalı korumalıdır:

- Silinemez ve zorla üzerine yazılamaz (force push).
- Birleştirme istekleri (PR) lint, build ve test kontrolleri geçmeden birleştirilemez.
- Depo sahibi doğrudan gönderebilir.

İlk yayından sonra değiştirilemeyenler:

- **Eklenti kimliği `guideline-tracker@example.org`:**
  - Zotero eklentiyi bu kimlikle tanır; değiştirmek bütün kullanıcıların güncellemesini bozar.
  - Yalnızca bir tanımlayıcıdır; `example.org`'a hiç bağlanılmaz.
- **Güncelleme adresi:** değiştirmek için hâlâ eski adresi okuyan bir ara sürüm gerekir.
