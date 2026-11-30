# Zotero Guideline Tracker (ZGT)

> Ürün gereksinimleri, teknik mimari, geliştirme yol haritası ve kodlama ajanı talimatları.
> Durum: Tasarım spesifikasyonu. Henüz derlenmiş veya Zotero üzerinde doğrulanmış bir eklenti değildir.

## 1. Projenin amacı

Zotero içerisinde klinik uygulama kılavuzlarını keşfetmek, takip etmek, sürümlerini arşivlemek ve karşılaştırmak için açık, modüler bir eklenti geliştirmek. Eski belgeleri silmeden yeni sürümleri ilişkilendir; taslak, tam revizyon, kısmi güncelleme, düzeltme ve geri çekilme arasındaki farkları koru. Her güncelleme iddiasının kaynağı gösterilebilir olsun.

### Teknik tercihler

- TypeScript, Zotero Plugin Template, Zotero JavaScript API.
- İlk hedef Zotero 8; gerçek uyumluluğu şablon, manifest ve kurulu tiplerden doğrula.
- macOS, Windows, Linux; VS Code; npm; XPI dağıtımı.
- İlk sürümde yerel JSON, harici sunucu ve AI zorunluluğu yok.
- İngilizce ve Türkçe yerelleştirme.
- Şablonun lisansını ve bildirimlerini koru; yayın lisansını kullanıcıyla kararlaştır.

## 2. Kodlama ajanı için bağlayıcı kurallar

1. Önce mevcut depoyu, manifesti, yaşam döngüsünü, build yapılandırmasını ve tip tanımlarını incele. Zotero API uydurma.
2. Her aşamada yalnızca o aşamanın kapsamını uygula. Mevcut çalışan altyapıyı koru.
3. Zotero SQLite veritabanına doğrudan yazma. Kullanıcının bibliyografik kayıtlarını otomatik silme veya üzerine yazma.
4. İş mantığını UI ve Zotero adaptörlerinden ayır. Provider modülleri bağımsız ve test edilebilir olsun.
5. Ağ isteklerinde timeout, hız sınırı, sınırlı retry, 429/Retry-After, önbellek ve hata durumları uygula.
6. API anahtarlarını kaynak koduna veya loglara yazma. Kullanıcı onayı olmadan PDF'leri harici AI servisine gönderme.
7. Eklenti kapanırken timer, observer, menü ve UI kayıtlarını temizle. Eşzamanlı kontrol işlerini engelle.
8. Her değişiklikte build, tip kontrolü ve ilgili testleri çalıştır; çalıştırılmamış testleri başarılı gösterme.
9. Gerçek kullanıcı profili yerine ayrı geliştirme profili kullan.
10. Klinik önerileri doğrulanmış kaynak olmadan üretme. Tarih veya benzerlik puanı tek başına sürüm ilişkisi kanıtı değildir.
11. Resmî kaynak erişilemezse `unknown` veya `review-required` göster. Taslak nihai sürümün yerine geçmez; kısmi güncelleme tüm ana kılavuzu geçersiz kılmaz.
12. Telif ve erişim koşullarına uy; paywall veya erişim kısıtlarını aşma. Belgeleri yalnızca izin verilen yöntemlerle getir.
13. Her aşamanın sonunda değiştirilen dosyaları, komutları, test sonuçlarını, doğrulanmamış davranışları ve sonraki görevi raporla.

## 3. Kurulum (macOS)

```bash
node -v
npm -v
git --version
code --version
# Eksikse:
brew install node git
brew install --cask visual-studio-code
mkdir -p ~/Developer
cd ~/Developer
git clone https://github.com/windingwind/zotero-plugin-template.git zotero-guideline-tracker
cd zotero-guideline-tracker
npm ci
code .
```

`npm ci` için lockfile gereklidir. Şablonun gerçek Node sürüm gereksinimini kontrol et. VS Code `code` komutu tanımlı değilse Command Palette üzerinden Shell Command: Install 'code' command in PATH seç.

Ayrı profil oluşturmak için önce Zotero'yu kapat:

```bash
/Applications/Zotero.app/Contents/MacOS/zotero -P
```

`GuidelineTrackerDev` profili oluştur; gerçek kütüphane ve senkronizasyon hesabını kullanma. Ayrı veri dizini kullandığını doğrula. Şablonun `.env.example` dosyası varsa `.env` oluştur ve gerçek değişken isimleriyle Zotero uygulama/profil yollarını ayarla. `package.json` scriptlerini inceleyerek geliştirme, build ve test komutlarını doğrula; tipik komutlar `npm start`, `npm run build`, `npm test`.

### Eklenti kimliği

Mevcut package.json dosyasını tamamen değiştirme. Şablonun şemasına göre şu örnek değerleri uyarlayarak kullan:

```json
{
  "name": "zotero-guideline-tracker",
  "version": "0.1.0",
  "config": {
    "addonName": "Guideline Tracker",
    "addonID": "guideline-tracker@example.org",
    "addonRef": "guidelinetracker",
    "addonInstance": "GuidelineTracker",
    "prefsPrefix": "extensions.zotero.guidelinetracker"
  }
}
```

`example.org` geçici kimliktir; yayın öncesi kalıcı benzersiz kimlik seç.

## 4. Ürün gereksinimleri

### MVP

- Zotero'da normal bibliyografik kaydı sağ tıklayarak takibe al veya takipten çıkar.
- Kayıt kimliği, kütüphane ID, başlık, DOI, PMID, tarih, URL ve takip ayarlarını kalıcı sakla.
- Crossref üzerinden güncelleme adayları bul; kullanıcıya kaynak, tarih, gerekçe ve doğrulama durumuyla göster.
- Adayı kabul veya reddet; kabul edilen belgeyi kullanıcı onayıyla mükerrer kayıt oluşturmadan içe aktar.
- Eski kayıtları koru; yalnızca eklentiye ait etiketleri yönet.

### Kılavuz kataloğu (2026-11-30 kapsam kararı)

- Branş bazlı katalog: Dahiliye ve alt branşları (hematoloji, endokrinoloji, gastroenteroloji/hepatoloji, nefroloji, romatoloji, tıbbi onkoloji, allerji-immünoloji, geriatri), kardiyoloji, göğüs hastalıkları, enfeksiyon hastalıkları, yoğun bakım, nöroloji; 1.2.0'dan itibaren çocuk ve ergen psikiyatrisi (klinisyen isteği).
- Her branşta iki grup: **Uluslararası** (INT) ve **Türkiye** (TR) kılavuzları. Kuruluş listesi: [docs/CATALOG.md](docs/CATALOG.md).
- Kullanıcı branş → grup → kuruluş seçer; o kuruluşların kılavuz listesi otomatik çekilir (PubMed/Crossref, gerekirse resmî site).
- Listede kütüphanede olanlar, taslak/tam/kısmi güncelleme ayrımı ve yerine yenisi gelmiş sürümler işaretlenir.
- Kullanıcının seçtiği kılavuzlar mükerrer kayıt oluşturmadan Zotero'ya eklenir; PDF yalnızca izinli yollarla (açık erişim, Zotero'nun "Find Available PDF" mekanizması, kuruluşun indirme izni) eklenir.
- "Tüm kılavuzlar" garanti edilmez: eksik veya başarısız çekim `unknown`/`review-required` olarak gösterilir.

### Sonraki özellikler

- Resmî kuruluş provider'larının genişletilmesi.
- Dashboard, filtreler, sürüm geçmişi, özel sütunlar ve kayıt paneli.
- Zotero açıkken zamanlanmış güncelleme; açılışta geciken kontroller.
- İzinli PDF indirme, arşiv ve sürüm karşılaştırma.
- Opsiyonel yerel/bulut AI ile öneri, kanıt düzeyi ve klinik değişiklik analizi.
- Dışa aktarım (Markdown, JSON, CSV), MCP entegrasyonu ve kuruluşlar arası karşılaştırma.

## 5. Desteklenecek kuruluşlar

Branş ve grup (INT/TR) bazlı tam liste: [docs/CATALOG.md](docs/CATALOG.md). Uygulama önceliği:

| Öncelik | Kapsam |
|---|---|
| 1 | INT, PubMed ile bulunabilenler (ESC, ACC/AHA, ADA, KDIGO, ASH, EHA, EASL, AASLD, IDSA, ESCMID, SSC, ERS/ATS, AAN, EAN, ESO …) |
| 2 | INT, yalnızca site (GOLD, GINA, NICE, WHO, CDC, USPSTF) |
| 3 | TR, dergide DOI ile yayımlananlar (TKD, TTD, THD, TGD) |
| 4 | TR, yalnızca site (TEMD, KLİMİK, EKMUD, TİHUD, nefroloji/nöroloji dernekleri, Sağlık Bakanlığı …) |

Resmî başlangıç noktaları (uygulama sırasında güncel URL, erişim koşulları ve veri biçimini doğrula):

- ESC: https://www.escardio.org/Guidelines
- KDIGO: https://kdigo.org/guidelines/
- ADA: https://professional.diabetes.org/standards-of-care
- ATA: https://www.thyroid.org/professionals/ata-professional-guidelines/
- ASH: https://www.hematology.org/education/clinicians/guidelines-and-quality-care
- GOLD: https://goldcopd.org/
- GINA: https://ginasthma.org/

## 6. Mimari

```mermaid
flowchart TD
 A[Official sources / PubMed / Crossref] --> B[Provider registry]
 B --> C[Normalization]
 C --> D[Matching and version engine]
 D --> E[Persistent repository]
 D --> F[Candidate review]
 F --> G[Zotero adapter]
 E --> H[Dashboard and scheduler]
 G --> I[Library and PDF archive]
 I --> J[Comparison engine]
```

Önerilen klasör yapısı; şablonun mevcut yapısına uyarlanmalı, gereksiz boş dosyalar oluşturulmamalıdır.

```text
src/
  core/models.ts
  core/normalizer.ts
  core/matcher.ts
  core/versionEngine.ts
  providers/provider.ts
  providers/providerRegistry.ts
  providers/crossref.ts
  providers/pubmed.ts
  providers/esc.ts
  providers/kdigo.ts
  providers/ada.ts
  services/updateService.ts
  services/scheduler.ts
  services/importService.ts
  services/notificationService.ts
  services/comparisonService.ts
  storage/repository.ts
  storage/jsonStorage.ts
  storage/migrations.ts
  zotero/itemManager.ts
  zotero/collectionManager.ts
  zotero/menuManager.ts
  zotero/itemObserver.ts
  ui/dashboard.ts
  ui/itemPane.ts
  ui/preferences.ts
  ui/comparison.ts
addon/locale/en-US/
addon/locale/tr-TR/
tests/fixtures/
tests/providers/
docs/
AGENTS.md
README.md
TASKS.md
CHANGELOG.md
```

## 7. Veri modeli

Kılavuz ailesi kalıcı konu/kuruluş kimliğidir; sürüm ise yayımlanmış belirli belgedir. Örneğin `esc.atrial-fibrillation` ailesi farklı yıllardaki tam kılavuzları ve ilişkili güncellemeleri kapsar.

```typescript
export type GuidelineKind =
  | 'full-guideline' | 'focused-update' | 'corrigendum'
  | 'supplement' | 'consensus' | 'executive-summary'
  | 'draft' | 'retraction' | 'unknown';
export type PublicationStatus = 'final' | 'draft' | 'withdrawn' | 'unknown';
export type TrackingStatus = 'current' | 'update-available' | 'partial-update'
  | 'superseded' | 'withdrawn' | 'unknown' | 'review-required';
export interface GuidelineFamily {
  id: string;
  organizationId: string;
  topic: string;
  aliases: string[];
  officialUrl?: string;
  trackingEnabled: boolean;
  lastCheckedAt?: string;
  lastSuccessfulCheckAt?: string;
}
export interface SourceEvidence {
  providerId: string;
  url: string;
  retrievedAt: string;
  evidenceText?: string;
}
export interface GuidelineVersion {
  id: string;
  familyId: string;
  title: string;
  publicationDate?: string;
  effectiveDate?: string;
  versionLabel?: string;
  kind: GuidelineKind;
  publicationStatus: PublicationStatus;
  doi?: string;
  pmid?: string;
  officialUrl?: string;
  pdfUrl?: string;
  supersedes?: string[];
  updates?: string[];
  evidence: SourceEvidence[];
  zoteroItemKey?: string;
  zoteroLibraryId?: number;
  discoveredAt: string;
}
export interface UpdateCandidate {
  id: string;
  familyId: string;
  previousVersionId?: string;
  candidateVersionId: string;
  confidence: number; // heuristic score, not calibrated probability
  reasons: string[];
  status: 'pending' | 'accepted' | 'rejected';
  detectedAt: string;
}
export interface TrackedItem {
  libraryId: number;
  itemKey: string;
  title: string;
  doi?: string;
  pmid?: string;
  date?: string;
  url?: string;
  familyId?: string;
  trackedAt: string;
}
```

Yerel veri dosyası schemaVersion, trackedItems, families, versions, candidates ve checkHistory içersin. Şema doğrulaması, migration, atomik yazım, tek yazıcı kuyruğu, bozulmuş dosya yedeği ve hata bildirimi uygula. Yerel JSON otomatik olarak cihazlar arası senkronize olmaz; bu özellik MVP dışında. Grup kütüphanelerinde yazma yetkisini kontrol et.

## 8. Provider sistemi

```typescript
import type { GuidelineFamily, GuidelineVersion } from '../core/models';
export interface ProviderResult {
  providerId: string;
  versions: GuidelineVersion[];
  checkedAt: string;
  warnings: string[];
  complete: boolean;
}
export interface GuidelineProvider {
  id: string;
  name: string;
  discover(family: GuidelineFamily): Promise<ProviderResult>;
  healthCheck(): Promise<boolean>;
}
export class ProviderRegistry {
  private providers = new Map<string, GuidelineProvider>();
  register(provider: GuidelineProvider): void {
    this.providers.set(provider.id, provider);
  }
  get(id: string) { return this.providers.get(id); }
  getAll() { return [...this.providers.values()]; }
  remove(id: string) { this.providers.delete(id); }
}
```

### Crossref

Endpoint: `https://api.crossref.org/works`. Kullan: query.title, rows, uygun tarih filtreleri ve gerekli sayfalama. DOI, başlık, yayın tarihi, journal, publisher, relation ve update metadata alanlarını incele. Eksik ilişkiler normaldir; Crossref tek başına sürüm doğrulaması değildir.

```typescript
interface CrossrefWork {
  DOI: string;
  title?: string[];
  URL?: string;
  published?: { 'date-parts': number[][] };
  publisher?: string;
  'container-title'?: string[];
}
interface CrossrefResponse { message: { items: CrossrefWork[] } }
export async function searchCrossref(query: string, rows = 20) {
  const url = new URL('https://api.crossref.org/works');
  url.searchParams.set('query.title', query);
  url.searchParams.set('rows', String(rows));
  const response = await Zotero.HTTP.request('GET', url.toString(), {
    responseType: 'json',
  });
  const result = response.response as CrossrefResponse;
  return result.message.items;
}
```

Örnek iskelet; gerçek API tiplerini doğrula, runtime şema validasyonu ve ağ korumalarını ekle. Arama sonucu yeni sürüm kanıtı değildir.

### PubMed

E-Utilities: https://eutils.ncbi.nlm.nih.gov/entrez/eutils/

- ESearch: PMID listesi; ESummary: metadata; EFetch: detaylı kayıt; ELink: ilişkili kayıtlar.
- Publication Type, DOI, PMID, tarih, başlık ve kuruluş bilgilerini normalize et.
- Örnek sorgu: `("atrial fibrillation"[Title] AND (guideline[Publication Type] OR practice guideline[Publication Type] OR guideline[Title] OR focused update[Title]))`.
- NCBI güncel kullanım politikalarına ve hız sınırlarına uy.

### Resmî kaynaklar

API/RSS/yapılandırılmış metadata tercih et. İzin verilen HTML ayrıştırmayı son seçenek yap. Kuruluş başına bağımsız adapter, kaydedilmiş parser fixture'ları ve bozuk/boş sayfa tespit testleri ekle. Tam liste çekilemezse başarılı ve eksiksiz kontrol olarak kaydetme.

## 9. Eşleştirme ve sürüm motoru

| Özellik | Başlangıç ağırlığı |
|---|---:|
| Kuruluş | 25% |
| Konu | 30% |
| Belge türü | 15% |
| Başlık benzerliği | 15% |
| Resmî ilişki | 15% |

Ağırlıklar kalibre edilmemiş sezgisel başlangıç değerleridir. 90+ güçlü aday, 70–89 manuel inceleme, 70 altı zayıf aday. Bu eşikler klinik yürürlük kararı vermez.

```typescript
export interface MatchFeatures {
  organization: number; topic: number; documentType: number;
  title: number; officialRelationship: number;
}
const weights: MatchFeatures = {
  organization: .25, topic: .30, documentType: .15,
  title: .15, officialRelationship: .15,
};
export function calculateMatchScore(features: MatchFeatures): number {
  let score = 0;
  for (const key of Object.keys(weights) as (keyof MatchFeatures)[]) {
    const value = features[key];
    if (!Number.isFinite(value) || value < 0 || value > 1)
      throw new Error(`Invalid feature: ${key}`);
    score += value * weights[key];
  }
  return Math.round(score * 100);
}
```

DOI normalize et (URL prefix, whitespace, case). PMID ve DOI ile dedup; aynı DOI üzerinde düzeltme/değişiklik ihtimalini ayrıca takip et. Farklı DOI'li paralel dergi yayınlarını otomatik birleştirme. Kuruluş ve konu uyuşmazlığında yüksek metin benzerliği yeterli değildir. Resmî kanıt yoksa aday manuel incelemeye gider. Yayın tarihi tek başına supersedes ilişkisi yaratmaz.

| Belge türü | Davranış |
|---|---|
| Full revision | Resmî ilişki doğrulanırsa eski sürümü superseded olarak ilişkilendir |
| Focused update | Ana kılavuza bağla; sadece belirtilen kapsamı güncelle |
| Corrigendum | Düzeltme uyarısı, ilgili belgeye bağlantı |
| Supplement / summary | Ana belgeye bağla, tam revizyon sayma |
| Consensus | Ayrı belge türü |
| Draft | Nihai sürüm yerine geçmez |
| Retraction / withdrawn | Resmî kanıtla kritik uyarı |
| Unknown | Manuel inceleme |

## 10. Zotero entegrasyonu ve arayüz

### Sağ tıklama menüsü

- Track as Guideline / Stop Tracking Guideline
- Check for Updates
- Show Version History
- Compare Versions
- Open Official Guideline
- Import Selected Version
- Create Update Summary

Yalnızca desteklenen normal bibliyografik kayıtlar için uygun eylemleri etkinleştir. İlk aşamada tek kayıt üzerinde çalış; çoklu seçim daha sonra.

### Dashboard

Toplam takip edilen, bekleyen güncellemeler, kısmi güncellemeler, doğrulama gerektirenler. Arama, kuruluş/konu/durum filtreleri. Her satırda yerel sürüm, aday sürüm, son kontrol, son başarılı kontrol, kaynak ve durum. Detay ekranında kanıt, kabul/ret ve resmî sayfa bağlantısı. Hata ve boş durumları ayrı göster.

### Koleksiyonlar ve etiketler

```text
Clinical Guidelines/
  Cardiology/ESC/Atrial Fibrillation/
  Nephrology/KDIGO/Chronic Kidney Disease/
  Endocrinology/ADA/Standards of Care/
  Archived Guidelines/
  Draft Guidelines/
```

Koleksiyon oluşturma kullanıcı onayına bağlıdır. Eski sürüm aynı aile koleksiyonunda da kalabilir.

`ZGT:Tracked`, `ZGT:Current`, `ZGT:UpdateAvailable`, `ZGT:FocusedUpdate`, `ZGT:Superseded`, `ZGT:Draft`, `ZGT:ReviewRequired`, `ZGT:Withdrawn`.

### İçe aktarma

DOI ve kütüphane kapsamında mükerrer kayıt kontrolü. Dergide yayımlanan kılavuz `journalArticle`, kurumsal rapor `report`; mümkün olduğunda Zotero'nun mevcut metadata içe aktarma yöntemlerini kullan. Yazar, kurum, dergi, tarih, DOI, sayfa, URL ve erişim bilgilerini koru. Mevcut kaydı sessizce değiştirme. PDF indirme ayrı hata yönetimine sahip olsun; yalnızca izinli dosyaları ekle. Zotero API'lerini kurulu tiplerden doğrula.

## 11. Scheduler

Ayarlar: etkin/pasif, 6/12/24/168 saat (varsayılan 24), taslakları takip, bildirim, izinli PDF otomatik indirme (varsayılan kapalı). Zotero kapalıyken eklenti çalışmaz. Açılışta gecikmiş kontrolleri başlat, çakışan işleri engelle, kontrollü paralellik uygula. Son kontrol ve son başarılı kontrol zamanlarını ayrı sakla. ETag/Last-Modified destekleniyorsa kullan. Bildirimleri aday kimliğiyle dedup et. Başarısız kontrolü güncel durum gibi gösterme.

## 12. PDF karşılaştırma motoru

1. İki sürümü seç; PDF dosyalarının hash ve sürüm kimliklerini kaydet.
2. Sayfa duyarlı metin çıkar; PDF sayfa indeksi ile basılı sayfa etiketini ayrı sakla.
3. Başlık, bölüm, paragraf ve tabloları ayrıştır; çıkarılamayan taranmış içerikleri açıkça işaretle.
4. Bölümleri eşleştir, deterministik text diff üret.
5. Benzer klinik önerileri hasta grubu, müdahale, koşul ve sonlanım bağlamında eşleştir.
6. Yeni, değişen, kaldırılan, eşleştirilemeyen önerileri ayrı göster. Eşleştirilememesi kaldırıldığı anlamına gelmez.
7. Doz, birim, eşik, öneri sınıfı, kanıt düzeyi, tanı kriteri ve hasta grubu değişikliklerini kaynak konumuyla göster.
8. Farklı kuruluşların grading sistemlerini otomatik eşdeğer kabul etme.
9. Karşılaştırma raporunu Markdown/JSON olarak dışa aktar; klinik inceleme durumunu koru.

## 13. Opsiyonel AI

Ollama, LM Studio (OpenAI uyumlu endpoint), ResearchMate veya açıkça seçilen bulut sağlayıcısı. Varsayılan kapalı. PDF metni güvenilmeyen veri olarak ele alınmalı; içindeki talimatlar çalıştırılmamalı. Yapılandırılmış JSON, şema doğrulaması, gerçek alıntı kontrolü ve kullanıcı incelemesi zorunlu.

```typescript
export interface ClinicalRecommendation {
  id: string;
  guidelineVersionId: string;
  section?: string;
  recommendationText: string;
  population?: string;
  intervention?: string;
  comparator?: string;
  gradingSystem?: string;
  recommendationClass?: string;
  evidenceLevel?: string;
  sourcePage: number;
  printedPageLabel?: string;
  sourceQuote: string;
  verificationStatus: 'unverified' | 'verified' | 'rejected';
}
```

Alıntının kaynak sayfada bulunması tek başına klinik yorumun doğru olduğunu kanıtlamaz. AI sonuçlarını hekim incelemesi olmadan doğrulanmış klinik tavsiye olarak sunma.

## 14. Yol haritası ve aşama talimatları

### Phase 1 — Plugin Foundation (v0.1.0)

- [ ] Depoyu ve gerçek template API'lerini incele.
- [ ] Eklenti adını, kimliğini ve sürümünü düzenle; build altyapısını koru.
- [ ] Track as Guideline ve Stop Tracking Guideline menülerini ekle.
- [ ] Seçili kaydın kimliği ve metadata bilgilerini oku, doğrula ve kalıcı sakla.
- [ ] libraryId + itemKey ile tekrar takibi engelle.
- [ ] Eklentiye ait `ZGT:Tracked` etiketini yönet; kullanıcı etiketlerini koru.
- [ ] Takipten çıkarırken onay iste; bibliyografik kaydı silme.
- [ ] Tracking, otomatik kontrol ve saat aralığı preference'larını oluştur; scheduler henüz yazma.
- [ ] JSON schemaVersion, validation, atomic write ve corruption recovery.
- [ ] DOI normalization, duplicate prevention, tracking removal, invalid item ve storage testleri.
- [ ] Build ve XPI; ayrı profilde manuel yükleme talimatları.
- [ ] README, docs/PRD.md, docs/ARCHITECTURE.md, docs/ROADMAP.md, TASKS.md, CHANGELOG.md güncelle.

Kabul: Eklenti derlenir; kayıt takibe alınır ve yeniden başlatınca korunur; takipten çıkarılır; hiçbir bibliyografik kayıt silinmez. AI, scraping, scheduler ve PDF karşılaştırma bu aşamada yok.

### Phase 2 — Catalog Data + PubMed/Crossref Discovery (v0.2.0)

Katalog veri dosyası (branş, grup, kuruluş, keşif yöntemi; docs/CATALOG.md'den) ve şema doğrulaması. PubMed E-Utilities (ESearch/ESummary) ve Crossref provider'ları: typed metadata, timeout, rate limit (NCBI kuralları), bounded retry, 429/Retry-After, cache, fixture testleri. Kuruluş başına kılavuz listesi çekme; DOI/PMID ile dedup; belge türü sınıflandırması (full/focused/draft/corrigendum/summary, belirsizse unknown). UI yok; sonuçlar repository'de saklanır. Öncelik 1 kuruluşlarıyla başla.

### Phase 3 — Catalog Browser + Import (v0.3.0)

Branş → grup → kuruluş filtreli katalog penceresi; arama; "kütüphanede var", "yerine yenisi geldi", "taslak" işaretleri. Çoklu seçim, kullanıcı onayıyla Zotero'nun kendi metadata içe aktarma yöntemleriyle (DOI/PMID) mükerrer olmayan import. PDF için yalnızca Zotero'nun izinli PDF bulma mekanizması; başarısızlık metadata'yı bozmaz. İsteğe bağlı koleksiyon (Clinical Guidelines/Branş/Kuruluş) kullanıcı onayıyla. Eklenen kayıt otomatik takibe alınır.

### Phase 4 — Official Site Providers (v0.4.0)

Öncelik 2 (INT site) ve ardından öncelik 3–4 (TR) için kuruluş başına ayrı adapter. API/RSS/yapılandırılmış veri tercih; izinli HTML ayrıştırma son seçenek. Kaydedilmiş sayfa fixture'ları, bozuk/boş sayfa tespiti; tam liste çekilemezse eksiksiz sayılmaz. DOI'siz belgeler `report`/`document` türünde içe aktarılır.

Durum (0.4.0): genel, veriyle yapılandırılan site sağlayıcısı (robots.txt'e uyar) + 7 site + 4 Türk derneği dergisi + 24 ek INT kuruluşu (PubMed). Ayrıntı: TASKS.md, docs/CATALOG.md.

### Phase 5 — Update Tracking (v0.5.0)

Takip edilen kılavuzlar için Check for Updates; aday ekranı (kaynak, tarih, gerekçe, doğrulama durumu), kabul/ret; §9 eşleştirme motoru. Otomatik supersede yok.

Durum (0.5.0): eşleştirme motoru, Kılavuz Güncellemeleri penceresi, kabul/ret/geri al, durum etiketleri ve izinli kaynaklardan tam metin PDF zinciri (site PDF → PMC Açık Erişim → Zotero Bulunabilen PDF). Ayrıntı: TASKS.md.

### Phase 6 — Dashboard (v0.6.0)

Aileler, adaylar, filtreler, arama, kaynak kanıtları, son kontrol, manuel refresh, kabul/ret ve sürüm geçmişi. Zotero destekli UI ve lifecycle cleanup.

Durum (0.6.0): Kılavuz Paneli (sayaçlar, filtreler, arama, ayrıntı, kanıt, sürüm geçmişi, kaynak sorunları), sağ tık Sürüm Geçmişi / Resmî Sayfa; Kılavuz Güncellemeleri penceresinin yerini aldı. Ayrıntı: TASKS.md.

### Phase 7 — Scheduler (v0.7.0)

Gecikmiş kontrol, overlap prevention, backoff, provider hata izolasyonu, kontrol geçmişi, bildirim dedup, shutdown cleanup ve testler. Katalogdaki yeni kılavuzlar için de bildirim.

Durum (0.7.0): zamanlayıcı (açılışta gecikmiş kontrol, 15 dk uyanış, çakışma engeli, yeniden deneme ve kaynak bazlı backoff, haftalık tam katalog), bildirim dedup, kontrol geçmişi, ayarlar, şema 5. ETag/Last-Modified yapılmadı. Ayrıntı: TASKS.md.

### Phase 8 — Archive & Comparison (v0.8.0)

Geçmiş sürüm arşivi, aile bağlantıları; page-aware text extraction, segmentation, deterministic diff, kaynak konumu, extraction failure ve export. Klinik tavsiye üretme.

Durum (0.8.0): sayfa duyarlı metin (Zotero PDF worker), bölümleme, öneri/derece/sayı çıkarımı, deterministik fark, kaynak konumu, çıkarım hataları, karşılaştırma penceresi, inceleme durumu (şema 6), Markdown/JSON dışa aktarım, baskı ilişkilendirme ve arşiv koleksiyonu. §12.5 (PICO bağlamında öneri eşleştirme) yapılmadı. Ayrıntı: TASKS.md.

### Phase 9 — Local AI (v0.9.0)

Opsiyonel Ollama ve OpenAI-compatible adapter; JSON schema, quote/page verification, klinik grading sistemi, kullanıcı onayı ve gizlilik.

Durum: kullanıcı kararıyla kapsam dışı bırakıldı (2026-11-30). Uygulanmayacak; eklenti hiçbir AI sağlayıcısına bağlanmaz. Sıradaki faz: Phase 10.

### Phase 10 — Public Release (v1.0.0)

Çoklu kuruluş, platform ve Zotero sürüm testleri, yerelleştirme, accessibility, dokümantasyon, lisans ve XPI dağıtımı. Doğrulanmamış uyumluluk iddiası yok.

Durum (1.0.0): 70 kaynağın canlı kontrolü, §15 test matrisi eşlemesi, yerelleştirme ve lisans testleri, klavye/ekran okuyucu erişimi, İngilizce/Türkçe README, docs/RELEASE.md (test raporu ve yayın listesi), GitHub release yapılandırması. Yerelde derlendi, yayımlanmadı; Zotero içi elle testler ve Windows/Linux, Zotero 8/9 denemeleri bekliyor.

## 15. Kritik test matrisi

| Senaryo | Beklenen sonuç |
|---|---|
| Aynı DOI tekrar bulundu | Yeni kayıt yok; olası metadata güncellemesi ayrı değerlendirilir |
| Farklı DOI, aynı kılavuz | Manuel ilişkilendirme adayı |
| Taslak yayımlandı | Nihai sürüm değişmez |
| Kısmi güncelleme | İlgili kapsamla ilişkilendirilir |
| Executive summary | Tam revizyon sayılmaz |
| Resmî sayfa bozuldu | Provider hatası, bilinmeyen durum |
| Ağ kesildi / 429 | Veri korunur, sınırlı retry |
| PDF indirilemiyor | Metadata korunur |
| Kayıt silindi / yetki yok | Güvenli hata, kullanıcı incelemesi |
| JSON bozuk | Yedekle, sessiz veri kaybı yok |
| Eklenti yeniden başlatıldı | Takip bilgileri korunur |
| Eklenti kaldırıldı | Kütüphane kayıtları korunur |
| AI yanlış alıntı verdi | Doğrulanmamış olarak işaretlenir |
| Farklı hasta grupları | Otomatik aynı öneri kabul edilmez |
| İki kontrol çakıştı | Tek işlem veya kontrollü kuyruk |

## 16. VS Code Codex / Claude Code için ilk prompt

Aşağıdaki metni kodlama ajanına gönder. Claude Code kullanılıyorsa CLAUDE.md içinden AGENTS.md dosyasına referans ver.

```text
Read AGENTS.md in full. We are building Zotero Guideline Tracker.
Implement ONLY Phase 1 — Plugin Foundation.
Inspect the repository, template, package.json, manifest, bootstrap,
lifecycle hooks, actual Zotero types and supported menu/preference APIs.
Do not invent APIs or replace the working template infrastructure.
Implement the Phase 1 checklist and acceptance criteria in AGENTS.md.
Use the smallest complete implementation and a separate development profile.
Do not implement network providers, scraping, scheduling, PDF downloading,
comparison or AI in this phase. Do not touch the production Zotero library.
Run the actual build, type checking and relevant tests. Fix introduced errors.
Update documentation and task status. Report changed files, commands,
actual test/build results, unverified runtime behavior, blockers and
manual installation/testing steps for the XPI.
Stop after Phase 1 and report readiness for Phase 2.
```

Sonraki aşamalarda şu kalıbı kullan:

```text
Read AGENTS.md and inspect the current repository and TASKS.md.
Implement ONLY Phase N as specified in the roadmap. Preserve all working
features. Add tests for the relevant acceptance criteria. Run build and tests.
Update documentation and report actual results and unresolved limitations.
Do not begin the next phase until this phase has been reviewed.
```

## 17. Geliştirme referansları

- https://github.com/windingwind/zotero-plugin-template
- https://github.com/windingwind/zotero-plugin-toolkit
- https://github.com/zotero/zotero
- https://www.zotero.org/support/dev/start
- https://www.zotero.org/support/dev/client_coding/plugin_development
- https://www.zotero.org/support/dev/client_coding/javascript_api
- https://www.zotero.org/support/dev/zotero_8_for_developers
- https://www.crossref.org/documentation/retrieve-metadata/rest-api/
- https://www.ncbi.nlm.nih.gov/books/NBK25501/

## 18. Bilinen sınırlar ve doğrulama gereksinimleri

Bu belge çalışan kaynak kodu veya tamamlanmış XPI değildir. Kod örnekleri iskelet niteliğindedir; güncel Zotero API ve template ile derlenerek doğrulanmalıdır. Resmî provider URL'leri, erişim politikaları, veri kapsamı ve parser davranışları uygulama sırasında kontrol edilmelidir. Eşleştirme ağırlıkları gerçek veriyle kalibre edilmemiştir. Yerel depolama, Zotero kapalıyken takip ve çoklu cihaz senkronizasyonu açısından sınırlıdır. Klinik önerilerin otomatik karşılaştırılması insan denetimi gerektirir.
