# Görevler

**English:** [TASKS.md](TASKS.md)

## Faz 1 — Eklenti temeli (v0.1.0) — yapıldı, Zotero'da elle inceleme bekliyor

- [x] Depo ve şablonun gerçek API'leri incelendi (scaffold 0.9.4, toolkit 6, zotero-types 4.1.3)
- [x] Eklenti adı, kimliği ve sürümü; derleme altyapısı korundu
- [x] Kılavuz Olarak Takip Et / Kılavuz Takibini Bırak menüleri (`Zotero.MenuManager`)
- [x] Kayıt kimliği ve bilgilerinin okunması, doğrulanması, saklanması
- [x] libraryId + itemKey ile tekrar takip önleme
- [x] Yalnızca `ZGT:Tracked` yönetilir; kullanıcı etiketlerine dokunulmaz
- [x] Takibi bırakmadan önce onay; kayıtlar asla silinmez
- [x] Ayarlar: takip, otomatik kontrol, aralık (zamanlayıcı yok)
- [x] JSON schemaVersion, doğrulama, atomik yazma, bozulma kurtarma
- [x] Birim testleri: DOI normalleştirme, tekrarlar, kaldırma, geçersiz kayıtlar, depolama
- [x] Derleme ve XPI; elle kurulum adımları README'de
- [x] README, docs/PRD.md, docs/ARCHITECTURE.md, docs/ROADMAP.md, TASKS.md, CHANGELOG.md
- [ ] **GuidelineTrackerDev profilinde elle deneme** (docs/MANUAL-TESTS.md) — henüz yapılmadı
- [x] Zotero içi açılış testi (`npm test`) — CI'da Linux'ta çalışıyor

### Kararlar (1.0.0'da kapandı)

- **Eklenti kimliği:** `guideline-tracker@example.org` kalıcı oldu (yayından sonra değiştirilemez). Güncelleme adresi GitHub sürümleri.
- **Lisans:** 1.0.0 için AGPL-3.0-or-later; 1.1.0'dan itibaren PolyForm Noncommercial 1.0.0 (şablon kodu yeniden yazıldı).
- **Zotero sürümü:** `strict_max_version` 10.* (8.0–10.x); Zotero 11 denenene kadar kapalı.

## Faz 2 — Katalog verisi + PubMed/Crossref keşfi (v0.2.0) — yapıldı

- [x] Katalog verisi (branşlar, INT/TR grupları, kuruluşlar) + doğrulama
- [x] PubMed sağlayıcısı (ESearch/ESummary), NCBI sınırları, POST gövdeleri, örnek yanıtlar
- [x] Crossref sağlayıcısı (kayıt sorgusu, güncelleme ilişkileri), örnek yanıtlar
- [x] HTTP: zaman aşımı, hız sınırı, sınırlı yeniden deneme, 429/Retry-After, önbellek
- [x] Sınıflandırma (ilgililik + tür + durum) ve PMID/DOI tekilleştirme
- [x] Keşif hizmeti: hata yalıtımı, eksik işaretleme, çakışma önleme, iptal, kontrol geçmişi
- [x] Şema 2 + şema 1'den taşıma
- [x] En basit tetikleyici: Araçlar → Kılavuz Kataloğunu Güncelle (henüz katalog penceresi yok)
- [x] Yapılandırılmış 27 kuruluşun canlı kontrolü (2026-11-30): hepsi tam, 2.599 kayıt, 1.540'ı kılavuz
- [x] Zotero içinde çalıştırma — kullanıcı katalog güncellemesini Zotero'da çalıştırdı
- [x] Kalan INT kuruluşları PubMed'de — 0.4.0'da yapıldı; ERA (belirsiz kısaltma), NICE, WHO, CDC, NCCN hariç (NICE ve WHO 1.2.0'da eklendi)

### Bilinen sınırlar

- **Sınıflandırma:** başlık desenleri kurala dayalıdır. Bazı kılavuzlar "ilgili"ye, kılavuzlar hakkındaki bazı yayınlar "kılavuz"a düşebilir. Hiçbir şey silinmez; arayüz ikisini de gösterir.
- **PubMed kapsamı:** her kuruluş için 2010'dan bu yana en yeni 1000 PubMed kaydı alınır; fazlası eksik olarak işaretlenir.
- **Crossref:** bu dergilerde nadiren güncelleme ilişkisi bulunur (ör. OUP düzeltmelerinde hiç yok).

## Faz 3 — Katalog penceresi + ekleme (v0.3.0) — yapıldı

- [x] Katalog penceresi (branş → grup → kuruluş), arama, filtreler, sayılar
- [x] DOI/PMID ile "kütüphanede" işareti
- [x] Zotero.Translate.Search ile çoklu seçim ekleme (DOI → PMID yedeği), tekrar yok
- [x] Zotero.Attachments.addAvailableFile ile isteğe bağlı PDF; başarısızlıkta künye korunur
- [x] Eklenen kayıtlar etiketlenir ve takibe alınır
- [x] Görünüm modeli için birim testleri
- [x] Koleksiyona koyma (0.3.1): Kılavuzlar/Branş/Kuruluş, yalnızca kök ya da hiçbiri; kütüphanedeki kayıtlar da konabilir
- [ ] Grup kütüphaneleri — henüz desteklenmiyor (yalnızca Kütüphanem)
- [x] Sürümler arası "yerini yenisi aldı" işareti — Faz 5'te aile gruplamasıyla yapıldı
- [x] Zotero içinde çalıştırma — kullanıcı katalog penceresini ve eklemeyi Zotero 10.0.9'da kullandı

## Faz 4 — Resmî site sağlayıcıları (v0.4.0) — yapıldı

- [x] Genel, veriye dayalı site sağlayıcısı (liste sayfaları, tek düzey ayrıntı sayfaları, bağlantı/dışlama/kılavuz desenleri)
- [x] robots.txt ayrıştırıcı (RFC 9309, en uzun eşleşme, joker karakterler), her sayfa ve PDF'te uygulanır
- [x] Siteler: GOLD, GINA, TKD, TKAD, EKMUD, HİDER, Türk Yoğun Bakım Derneği (canlı kontrol 2026-11-30)
- [x] PubMed'de dergileri üzerinden TR dernekleri: TKD, THD, TGD, TTD
- [x] PubMed'de 24 INT kuruluşu daha
- [x] `url:` belgeleri, şema 3, "rapor" olarak ekleme + izinli PDF, URL ile kütüphanede tespiti
- [x] Kaydedilmiş sayfa örnekleri ve testler (103 birim testi)
- [ ] Zotero içinde çalıştırma — PDF'li rapor kaydı eklemesi Zotero'da henüz denenmedi (Türk kılavuzlarının katalogda göründüğü doğrulandı)
- [ ] Hâlâ yalnızca bağlantı olanlar (statik liste yok, JavaScript ile yükleniyor, robots.txt ile kapalı ya da lisans gerektiriyor):
  - Uluslararası: CDC, NCCN, ERA.
  - Türkiye:
    - TİHUD: liste robots.txt'nin yasakladığı /api/ adresinden geliyor.
    - Türk Nöroloji D.: kılavuz sayfaları üye girişi istiyor.
    - KLİMİK: kılavuz listesi yok, yalnızca haber yazıları var.
    - TTOD, TRD: kılavuz sayfası yok.
    - AID.
    - Akademik/Türk Geriatri: çoğu hasta broşürü.
    - TÜSAD: kılavuz listesi yok.
    - TARD: Akademi arama sayfası dinamik.
    - Sağlık Bakanlığı: kısmen HİDER üzerinden geliyor.
  - Bu derneklerin dergileri PubMed'de neredeyse yok (2026-11-30'da kontrol edildi). TEMD ve THBH 0.5.1'de eklendi.

### Bilinen sınırlar

- **Başlık:** site başlıkları bağlantı metninden gelir. Site yalnızca bir dosyaya bağlantı veriyorsa başlık dosya adından kurulur (ör. EKMUD, Türkçe karakter olmadan).
- **Yıl:** başlıktan veya dosya adından alınır; birçok Türkçe belgede yıl yok.
- **Kaybolan belgeler:** siteden kaybolan bir belge katalogda kalır; hiçbir şey silinmez.
- **Site değişiklikleri:** site düzenleri değişebilir. Değişen bir sayfa daha az belge verir ya da hiç vermez; kuruluş uyarı veya hatayla bildirilir.

## Faz 5 — Güncelleme takibi (v0.5.0) — yapıldı, Zotero'da elle inceleme bekliyor

- [x] §9 eşleştirme motoru (src/core/matcher.ts):
  - Ölçütler ve ağırlıklar: kuruluş .25, konu .30, belge türü .15, başlık .15, resmî ilişki .15.
  - ≥90 güçlü, 70–89 inceleme, <60 atılır.
  - Crossref kanıtı yoksa en çok 85.
- [x] Konu benzerliği, kuruluşun kendi başlıklarına göre ağırlıklandırılır (IDF). Şunlar ayrı tutulur:
  - farklı nitelemeler (hepatit B/C, tip 1/2);
  - farklı özgül sözcükler (probiyotik/prebiyotik, ADA bölümleri);
  - daha dar konular (KBH'de HCV ile KBH).
- [x] Düzeltmeler için aynı baskı denetimi; Crossref updated-by / geri çekme
- [x] Durum türetme:
  - Öncelik sırası: geri çekildi > yerini yenisi aldı (yalnızca kabul edilmiş tam revizyon) > güncelleme var > kısmi güncelleme > inceleme gerekli > bilinmiyor > güncel.
  - Başarısız kontrol asla "güncel" vermez.
- [x] Veri şeması 4 (aileler, sürümler, adaylar doğrulanır; kararlar yeniden kontrolde korunur)
- [x] Kılavuz Güncellemeleri penceresi: filtreler, arama, kayıt başına kontrol, kabul (onaylı) / ret / geri al, kaydırma korunur
- [x] Kabul et:
  - Yeni kaydı ekler ya da mevcut kaydı kullanır; aynı koleksiyona koyar; iki kaydı ilişkilendirir.
  - Etiketler: `Superseded` yalnızca tam revizyonda kullanılır; FocusedUpdate/Draft eskisini geçersiz kılmaz.
- [x] Tam metin PDF zinciri:
  - Sıra: site PDF'i (robots.txt'ye göre) → PMC Açık Erişim (NLM S3 veri seti, yalnızca açık erişim) → Zotero Bulunabilen PDF'i Bul.
  - Kullanıldığı yerler: katalogdan ekleme, kabul, "Eksik PDF'leri indir", kayıt menüsü.
- [x] Birim testleri (124)
- [ ] Zotero içinde çalıştırma (pencere, kabul akışı, PDF indirme henüz Zotero'da denenmedi)
- [ ] Grup kütüphaneleri — hâlâ yalnızca Kütüphanem

### Bilinen sınırlar

- **PMC Açık Erişim:** dernek kılavuzlarının çok azını kapsar (25 ESC kaydından oluşan canlı örnekte 0). Ücretsiz PDF'lerin çoğu Zotero'nun Bulunabilen PDF'i Bul özelliğinden gelir (Unpaywall / sizin çözümleyicileriniz).
- **Yıllık seriler:** aynı başlıklı yıllık seriler (ör. ADA Standards bölümleri) yeni sürüm olarak incelemeye sunulur; karar kullanıcınındır.
- **Ad değişikliği:** eşleştirme başlıklarla yapılır; adı değişen bir kılavuz kaçabilir ya da elle inceleme gerektirebilir.

## Faz 6 — Kılavuz Paneli (v0.6.0) — yapıldı, Zotero'da elle inceleme bekliyor

- [x] Saf panel modeli (src/ui/dashboardModel.ts): satırlar, filtreler, toplamlar, kaynak sorunları, sürüm geçmişi, kanıt satırları, resmî sayfa bağlantısı
- [x] Kılavuz Paneli penceresi, Kılavuz Güncellemeleri penceresinin yerini aldı: kutular, kuruluş filtresi, arama, tablo (yerel sürüm, aday, son kontrol, son başarılı kontrol, kaynak, durum)
- [x] Ayrıntı: gerekçeler, §9 kanıtı ve kaynak kanıtıyla adaylar, kabul (onaylı) / ret / geri al, sürüm geçmişi, kaynak başına kontrol durumu, resmî sayfa
- [x] Hata/sorun durumları (başarısız, eksik, hiç kontrol edilmemiş, yalnızca bağlantı) boş durumlardan ayrı
- [x] Kayıt menüsü: Kılavuz Sürüm Geçmişini Göster, Resmî Kılavuz Sayfasını Aç; Güncellemeyi Kontrol Et paneli kayıtta açar
- [x] Ortak DOM yardımcıları (src/ui/dom.ts), Zotero'nun kendi açılır listeleriyle; pencere kapanışta kapanır; kaydırma ve arama imleci korunur
- [x] Birim testleri (panel modeli)
- [ ] Zotero içinde çalıştırma (şimdiye kadar yalnızca taklit bileşenli tarayıcı ortamında çizildi)

### Bilinen sınırlar

- **Sürüm geçmişi:** katalogun aile hakkında bildiklerini gösterir. PubMed'in ya da bir sitenin hiç bulmadığı baskılar eksik kalır.
- **Resmî sayfa:** bilinen en iyi bağlantıdır (belge URL'si, DOI/PubMed, sonra kuruluşun sitesi); asıl sayfa olup olmadığı denetlenmez.

## Faz 7 — Zamanlayıcı (v0.7.0) — yapıldı, Zotero'da elle inceleme bekliyor

- [x] Saf politika (src/core/schedule.ts):
  - vade zamanı ve açılışta vakti geçmiş kontrol;
  - yeniden deneme beklemesi: 30 dk'dan başlayıp ikiye katlanır, en çok aralık kadar;
  - haftalık tam katalog;
  - kaynak başına bekleme: 6 sa'ten başlayıp ikiye katlanır, en çok 7 gün;
  - bildirim seçimi.
- [x] Zamanlayıcı (src/services/scheduler.ts, enjekte edilen bağımlılıklarla):
  - açılışta 2 dk gecikme, 15 dk'da bir yoklama;
  - aynı anda tek çalışma; kullanıcı işlerine yol verir;
  - durdurulunca iptal; her çalışma için kontrol geçmişi kaydı.
- [x] Çalışma zamanı (src/services/schedulerRuntime.ts): ayarlar, sessiz katalog / güncelleme / PDF çalışmaları, bildirim pencereleri, durum metni
- [x] Sağlayıcı hata yalıtımı: bir kaynağın hatası diğerlerini düşürmez; bütün kaynaklar başarısızsa çalışma başarısızdır, asla "güncel" değil
- [x] Bildirim tekilleştirme:
  - aday / belge kimliğiyle yapılır ve saklanır;
  - bir kuruluşun ilk dolumu ve ilk otomatik çalışma bildirim yağdırmaz;
  - taslaklar isteğe bağlı;
  - 3 başarısız çalışmadan sonra tek uyarı.
- [x] Ayarlar: bildirimler, taslaklar, otomatik izinli PDF (kapalı); ayarlarda ve panelde durum satırı
- [x] Veri şeması 5 (zamanlayıcı, bildirilenler, failureCount), taşımayla
- [x] Kapanış: zamanlayıcı durdurulur, süren iş iptal edilir
- [x] Birim testleri (zamanlayıcı politikası, sahte bağımlılıklarla zamanlayıcı, taşıma, depo)
- [ ] Zotero içinde çalıştırma (zamanlayıcılar ve bildirimler henüz Zotero'da denenmedi)
- [ ] ETag / Last-Modified koşullu istekler (AGENTS §11, "destekleniyorsa") — yapılmadı. Kaynaklara yük, haftalık katalog sınırı ve robots.txt ile zaten düşük tutuluyor.

### Bilinen sınırlar

- **Çalışma koşulu:** yalnızca Zotero açıkken çalışır; arka plan hizmeti yok.
- **Bildirimler:** Zotero açılır pencereleridir; tıklayınca panel açılmaz.
- **Katalog haberleri:** yalnızca otomatik kaynağı olan kuruluşları kapsar.

## Faz 8 — Arşiv ve karşılaştırma (v0.8.0) — yapıldı, Zotero'da elle inceleme bekliyor

- [x] Sayfa duyarlı metin (src/compare/extract.ts):
  - Zotero PDF bileşeninin tam metni sayfa sonlarından bölünür.
  - Sayfa üst/alt bilgileri çıkarılır.
  - Basılı sayfa numaraları (sayfa numarası satırları ve üst bilgiler) PDF sayfalarından ayrı tutulur.
  - Boş/taranmış sayfalar, eksik sayfa sınırları, kesilme ve başarısız okuma bildirilir.
- [x] Bölümleme:
  - başlıklar (numaralı / büyük harf);
  - paragraflar (sayfa sınırları boyunca birleştirilir);
  - tablolar (başlık yazıları, sayısal satırlar);
  - öneriler (derece işaretleri ve öneri ifadeleri, İngilizce ve Türkçe).
- [x] Dereceler: ESC, ACC/AHA, GRADE, güç ifadeleri, Türkçe sınıf/düzey; yalnızca aynı kuruluş ve sistem içinde karşılaştırılır (§12.8)
- [x] Birimli sayılar çıkarılır ve değişen çiftlerde karşılaştırılır (§12.7)
- [x] Belirlenimci fark (src/compare/diff.ts):
  - aynı blokların patience hizalaması;
  - benzer blokların dizinli, en iyiden başlayan eşleştirmesi (aynı boşlukta ≥ 0,5, taşınmışta ≥ 0,65);
  - kelime farkı (≥ 0,6);
  - "yalnızca A/B" asla kaldırıldı/yeni denmez (§12.6).
- [x] Rapor (src/compare/report.ts): konumlar ve inceleme durumuyla Markdown ve JSON dışa aktarma (§12.9)
- [x] Karşılaştırma penceresi: filtreler, arama, PDF sayfa bağlantıları (Zotero Reader), inceleme işaretleri ve durumu (şema 6), dışa aktarma
- [x] Giriş noktaları: kayıt menüsü "Kılavuz Sürümlerini Karşılaştır"; panelin sürüm geçmişinde "Karşılaştır"
- [x] Arşiv: baskıları ilişkilendirme; yerini yenisine bırakanları "Arşivlenmiş Kılavuzlar"a ekleme (onaylı, hiçbir şey kaldırılmaz)
- [x] Birim testleri: örnek kılavuz sayfaları, belirlenimcilik, performans.
  - Ayrıca yerel kütüphanedeki gerçek PDF'lerle pdf.js yedeğiyle denendi.
  - 499 sayfalık özdeş çift: 0 fark.
  - ATA 2015 ile 2025 (133/145 sayfa): 0,3 sn; doz/süre ve derece değişiklikleri sayfa konumlarıyla bulundu.
- [ ] Zotero içinde çalıştırma (PDF bileşeni çıktısı, Reader sayfa bağlantıları, pencere, dışa aktarma)
- [ ] §12.5 önerilerin hasta grubu/müdahale/sonlanıma göre eşleştirilmesi — yapılmadı (yapılandırılmış çıkarım gerekir; Faz 9 yapay zekâ iptal edildiği için kapsam dışı)

### Bilinen sınırlar

- **Tablolar:** tablo olarak yeniden kurulmaz; satırları metin olarak karşılaştırılır.
- **Çok değişmiş baskılar:** çok sayıda "yalnızca A/B" bloğu çıkar; bu beklenir ve bir yargı değildir.
- **Derece tanıma:** desene dayalıdır; alışılmadık gösterimler kaçar ve düz metin olarak görünür.
- **Basılı sayfa numaraları:** yalnızca sayfa numarası tek başına durduğunda ya da üst bilginin kenarında olduğunda bulunur.

## Faz 9 — Yerel yapay zekâ — iptal edildi

Kullanıcı kararıyla (2026-11-30) yapılmadı; eklenti hiçbir yapay zekâ hizmetine bağlanmaz.

## Faz 10 — Genel yayın (v1.0.0)

- [x] Çoklu kuruluş kontrolü: 70 otomatik kaynağın hepsinin canlı çalıştırılması (2026-11-30): 70/70 tam, 4.858 belge, 3.177 kılavuz (docs/RELEASE.tr.md §2)
- [x] Kritik test matrisi (AGENTS.md §15) testlere eşlendi; yalnızca Zotero'da sınanabilen satırlar elle testlere (docs/RELEASE.tr.md §3)
- [x] Uyumluluk: manifest 8.0–10.*; yalnızca Zotero 10.0.9 macOS'ta doğrulandı; doğrulanmamış iddia yok (README, docs/RELEASE.tr.md §4)
- [x] Yerelleştirme: çalışma anında oluşturulan anahtarlar dahil en-US/tr-TR eşlik testi (tests/unit/locale.test.ts)
- [x] Erişilebilirlik:
  - tıklanabilen her öğeye klavye erişimi;
  - yeniden çizimde odağın korunması ve odak çerçevesi;
  - ARIA adları, basılı ve seçili durumları;
  - eski tarih için renk dışı işaret;
  - hareket azaltma.
- [x] Belgeler: README (en) + README.tr.md, docs/DEVELOPMENT.md, docs/MANUAL-TESTS.md (1–48), docs/RELEASE.md; bütün İngilizce belgelerin `.tr.md` karşılıkları
- [x] Lisans (1.0.0): AGPL-3.0-or-later (şablon AGPL; 1.1.0'da değişti). XPI'da LICENSE.txt ve THIRD-PARTY-NOTICES.txt var; bir testle denetleniyor (tests/unit/license.test.ts).
- [x] XPI dağıtımı: GitHub sürümünde update.json/XPI adresleri; CI birim testlerini çalıştırıyor
- [ ] Zotero içinde elle testler (panel, zamanlayıcı, karşılaştırma, klavye, kurulum/yükseltme/kaldırma) — docs/RELEASE.tr.md §7
- [ ] Windows ve Zotero 8/9'da deneme (Linux: yalnızca CI açılış testi)
- [x] 2026-11-30'da yayımlandı:
  - GitHub sürümü v1.0.0 (XPI + `release` etiketinde update.json).
  - CI yeşil: lint, tür denetimi, birim testleri, derleme, Linux'ta Zotero açılış testi.
- [x] `main` dalı korundu: silme ve zorla üzerine yazma kapalı; PR'lar lint/build/test geçmeden birleştirilemez

## 1.1.0 — Ticari olmayan lisans

- [x] Lisans PolyForm Noncommercial 1.0.0 oldu (kullanıcı kararı); 1.0.0 AGPL olarak kalıyor
- [x] Şablondan gelen kod yeniden yazıldı:
  - yeni dosyalar: bootstrap.js, src/main.ts, src/lifecycle.ts, src/platform/ (dil, ayarlar, pencereler, günlük, bildirimler, dosya penceresi);
  - şablonun utils/hooks/addon/index dosyaları kaldırıldı;
  - yeni simgeler;
  - kendi derleme ayarımız, CI/yayın iş akışları, dependabot, .env.example, eslint ayarı;
  - VS Code ayarları ve şablon botları kaldırıldı.
- [x] Testler: lisans metni, Required Notice, bildirim dosyası, şablon dosyalarının yokluğu (196 birim testi)
- [ ] Zotero içinde çalıştırma (açılış, menüler, ayarlar sayfası, bildirimler, dışa aktarma penceresi) — Linux'ta CI açılış testi; macOS'ta kullanıcı

## 1.2.0 — Çocuk ve ergen psikiyatrisi

- [x] Yeni branş `cocuk-ergen-psikiyatri`; PubMed kaynakları AACAP, AAP (yalnızca ruh sağlığı), ESCAP, WFADHD, APA; TR uzlaşı kaynağı
- [x] Sınıflandırıcı: "practice parameter" ve "clinical report" başlıkları tam kılavuz; gerçek başlıklarla sınıflandırıcı testleri
- [x] Her branş için NICE, PubMed'deki NCBI Bookshelf kayıtlarından (`int.nice-<branş>`, başlık kelimesi süzgeçleri); PubMed okuyucusu kitap kayıtlarını okuyor; NICE kalıbı `anonymousTitles` (kılavuz yayın türü şart; kuruluş tahmininde kullanılmaz)
- [x] Her branş için WHO, aynı yolla (`int.who-<branş>`, yalnızca İngilizce; `publisherPattern` başka yayıncıların kayıtlarını atar); ortak `SPECIALTY_TOPICS`
- [x] 106 kaynağın canlı kontrolü (2026-11-30): 106/106 tam, 5.360 belge, 3.627 kılavuz
- [ ] NICE kılavuzları yerinde güncelliyor (aynı PubMed kaydı, yeni tarih): bunu güncelleme olarak algılamak
- [ ] Zotero içinde çalıştırma: katalog güncellemesi ve katalog penceresinde yeni branş

## Sıradaki

Bütün fazlar yapıldı (Faz 9 iptal). Kalanlar:

- docs/RELEASE.tr.md §7'deki elle testler;
- düzeltmeler 1.0.x olarak yayımlanır.
