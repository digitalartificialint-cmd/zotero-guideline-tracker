# Değişiklik günlüğü

**English:** [CHANGELOG.md](CHANGELOG.md)

## 1.2.0 — 2026-11-30

- **Yeni branş: çocuk ve ergen psikiyatrisi** (klinisyenlerin isteği). PubMed'den okunan kaynaklar:
  - AACAP: Practice Parameter ve Clinical Practice Guideline yayınları (J Am Acad Child Adolesc Psychiatry);
  - AAP: yalnızca ruh sağlığı kılavuzları ve klinik raporları (Pediatrics), ör. DEHB, GLAD-PC, otizm;
  - ESCAP: Eur Child Adolesc Psychiatry dergisindeki Avrupa kılavuzları (ESSTS Tourette kılavuzları, Avrupa DEHB Kılavuz Grubu, ESCAP otizm rehberi);
  - Dünya DEHB Federasyonu: Uluslararası Uzlaşı Bildirisi;
  - APA (Amerikan Psikiyatri Birliği): uygulama kılavuzları. Çoğu erişkinler için; ergenleri de kapsayanlar (ör. yeme bozuklukları) için listelendi;
  - "TR uzlaşı — çocuk ve ergen psikiyatrisi": PubMed'deki Türkiye uzlaşı yayınları (şimdilik az).
- **Her branşta NICE:** NICE kılavuzları artık PubMed üzerinden okunuyor; PubMed bunları NCBI Bookshelf kitap kaydı olarak dizinliyor. Her branş için başlık kelimeleriyle seçilen bir NICE kaynağı var (ör. çocuk ve ergen psikiyatrisinde DEHB, otizm, depresyon; kardiyolojide kalp yetmezliği, hipertansiyon). Yaklaşık 210 NICE kılavuzu. Zotero'ya, Zotero'nun PubMed içe aktarmasıyla kitap olarak eklenir ve Bookshelf sayfasına bağlanır.
  - NICE kılavuzunu yerinde günceller; yeni NICE sürümü çoğunlukla aynı PubMed kaydında kalır, yalnızca tarihi değişir. Güncelleme takibi bunu yeni baskı olarak göstermeyebilir.
  - PubMed okuyucusu artık kitap kayıtlarını okuyor (başlık, yayıncı, Bookshelf bağlantısı). NICE kaydı ancak PubMed onu kılavuz olarak etiketlemişse kılavuz sayılır; bir öğenin kuruluşu yalnızca başlığına bakılarak NICE diye tahmin edilmez.
- **Her branşta WHO:** WHO kılavuzları da aynı yolla okunuyor (NCBI Bookshelf kitap kayıtları, yalnızca İngilizce), NICE'la aynı başlık süzgeçleriyle; örneğin çocuk ve ergen psikiyatrisinde mhGAP ile WHO'nun ergen ruh sağlığı ve ebeveynlik kılavuzları. Yaklaşık 185 WHO kılavuzu. Aramanın getirdiği başka yayıncıların kayıtları alınmaz.
- CADDRA (Kanada DEHB kılavuzları) eklenmedi: kılavuzları satılıyor ya da yalnızca üyelere açık.
- **Belge türü:** başlığında "practice parameter" ya da "clinical report" geçenler artık tam kılavuz sayılıyor. Bu, AAN'ın "bilinmiyor" görünen eski "Practice parameter" kılavuzlarını da düzeltir.
- 106 kaynağın canlı kontrolü: 106/106 tam, 5.360 belge, 3.627 kılavuz.

## 1.1.0 — 2026-11-30

- **Lisans:** bu sürümden itibaren eklenti PolyForm Noncommercial License 1.0.0 ile lisanslanıyor. Ticari kullanım yasak; 1.0.0 ve öncesi AGPL-3.0-or-later ile kalıyor. Ayrıntı README'nin "Lisans" bölümünde.
- **Başlangıç kodu yeniden yazıldı:** yeni lisansın uygulanabilmesi için AGPL lisanslı eklenti şablonundan gelen parçalar baştan yazıldı:
  - açılış (`addon/bootstrap.js`);
  - giriş noktası ve yaşam döngüsü (`src/main.ts`, `src/lifecycle.ts`);
  - dil, ayarlar, pencere, günlük, bildirim ve dosya penceresi yardımcıları (`src/platform/`);
  - Zotero içi test, derleme ayarı, GitHub iş akışları ve `.env.example`.
- Şablonun VS Code ayarları ve botları kaldırıldı.
- **Yeni simge:** onay işaretli bir belge.
- **Davranış:** değişmedi. 196 birim testi var; şablon dosyalarının geri gelmediğini bir test denetliyor.

## 1.0.0 — 2026-11-30

İlk herkese açık sürüm (Faz 10); 2026-11-30'da GitHub'da yayımlandı.

- **Klavye:**
  - Katalog, Kılavuz Paneli ve karşılaştırma pencerelerinde tıklanabilen her şeye Tab ile gidilip Enter/Boşluk ile kullanılabiliyor: branş listesi, kuruluş çipleri, panel kutuları ve satırları, bağlantılar, filtreler.
  - Panel satırlarında ↑/↓ seçimi taşır; seçili satırda Enter kaydı Zotero'da gösterir.
  - Pencere yeniden çizildikten sonra odak aynı öğede kalır; odak çerçevesi görünür.
- **Ekran okuyucu:** arama kutularının, açılır listelerin ve satır kutucuklarının adları var. Aç/kapa düğmeleri basılı olup olmadıklarını bildirir; paneldeki seçili satır işaretlidir.
- **Görünüm:** son kontrol başarısızsa, son başarılı kontrol tarihinin yanında yalnızca turuncu renk değil, ⚠ işareti ve açıklama da gösterilir. Hareket azaltma ayarına uyulur.
- **Uyumluluk:** eklenti Zotero 8.0–10.x'e kurulabilir. Zotero 11, denenene kadar kurulamaz.
- **Dağıtım:** güncelleme dosyası ve XPI bağlantıları GitHub sürümlerine (`digitalartificialint-cmd/zotero-guideline-tracker`) yönlendirildi. GitHub'daki otomatik kontroller (CI) tür denetimini ve birim testlerini de çalıştırıyor.
- **Lisans:** XPI artık LICENSE.txt (AGPL-3.0-or-later) ve THIRD-PARTY-NOTICES.txt (zotero-plugin-toolkit, MIT) içeriyor.
- **Belgeler:**
  - README kullanım kılavuzu olarak İngilizce (README.md) ve Türkçe (README.tr.md) yeniden yazıldı: özellikler, uyumluluk, kurulum, ağ ve gizlilik, telif, veriler ve kaldırma, sınırlar.
  - Geliştirme notları ve elle test listesi docs/DEVELOPMENT.md ve docs/MANUAL-TESTS.md'ye taşındı. Elle test listesine 42–48 eklendi: klavye ve yayın kontrolleri.
  - docs/RELEASE.md: test raporu (70 kaynağın canlı kontrolü, §15 test matrisi, uyumluluk) ve yayın kontrol listesi.
  - Bütün açıklama belgelerinin Türkçe karşılıkları (`.tr.md`) eklendi.
- **Testler:** yerelleştirme eşliği (en-US/tr-TR metinleri, öznitelikler, değişkenler, çalışma anında oluşturulan anahtarlar) ve lisans/yayın bilgisi denetimleri. Toplam 195 birim testi.
- Faz 9 (yerel yapay zekâ) iptal edildi; eklentide yapay zekâ bileşeni yok.
- **Telif:** README'ye "Telif ve kullanım" bölümü eklendi:
  - PDF'ler kişisel kullanım içindir; yeniden dağıtmak telif hakkını ihlal edebilir.
  - Sitelerin kullanım koşulları otomatik denetlenmez.
- Testlerdeki site sayfaları, ZGT için yazılmış örnek sayfalarla değiştirildi. Başlıklar ve dosya adları uydurmadır; yalnızca bağlantı yapısı gerçek sitelere benzer.

## 0.8.2 — 2026-11-30

- **Düzeltme (devamı):** katalog, Kılavuz Paneli ve karşılaştırma pencereleri artık Zotero'nun kendi pencereleri gibi Firefox'un temel stil dosyasını (chrome://global/skin/global.css) yüklüyor. Bu dosya olmadan açılır menüler macOS'ta arka plansız açılıyor, seçenekler pencerenin üstünde ve dışında yazı olarak yüzüyordu.

## 0.8.1 — 2026-11-30

- **Düzeltme:** katalog penceresinin alt çubuğunda koleksiyon listesinin seçenekleri üst üste çiziliyordu (hayalet menüler).
  - **Neden:** bir seçenek seçilince pencere yeniden çiziliyor ve açılır liste, macOS menüsünü soldururken siliniyordu.
  - **Çözüm:** açılır listeler artık seçimi ancak menü kapandıktan sonra uyguluyor (katalog, panel, karşılaştırma). Alt çubuk da her kutucuk tıklamasında listeyi yeniden oluşturmuyor, aynı listeyi koruyor.

## 0.8.0 — 2026-11-30

- **Kılavuz sürümlerini karşılaştırma:** kayıt menüsünde "Kılavuz Sürümlerini Karşılaştır". PDF'i olan iki seçili kayıt, ya da tek kayıt ve kütüphanedeki aynı kılavuzun başka bir baskısı karşılaştırılır. Panelin sürüm geçmişinde her baskının yanında ayrıca "Karşılaştır" var. Eski baskı A, yeni baskı B'dir.
- **PDF okuma:** metin, Zotero'nun kendi PDF bileşeniyle bilgisayarda sayfa sayfa okunur; hiçbir yere gönderilmez.
  - Sayfa üst ve alt bilgileri çıkarılır; PDF sayfası ile basılı sayfa numarası ayrı tutulur.
  - Metinsiz (taranmış ya da görüntü) sayfalar, eksik sayfa sınırları ve okunamayan PDF'ler bildirilir, hiçbir zaman gizlenmez.
- **Bölümleme:** metin başlıklara, paragraflara, tablolara ve önerilere ayrılır. Öneriler iki yoldan tanınır:
  - derece işaretleri: "I A", "(1B)", "COR 2a LOE B-NR", "Strong recommendation", "Öneri sınıfı / Kanıt düzeyi";
  - ifadeler: "is recommended", "önerilir".
- **Belirlenimci (deterministik) karşılaştırma:**
  - Aynı metinler hizalanır (patience diff); benzer paragraflar, taşınmış olsalar da "değişti" olarak eşleştirilir.
  - Kalanlar "yalnızca A'da" / "yalnızca B'de" diye listelenir; bu, eşleşmedi demektir, kaldırıldı ya da yeni eklendi değil.
  - Birimli sayı değişiklikleri (doz, eşik, süre) ve öneri derecesi değişiklikleri konumlarıyla gösterilir.
  - Dereceler yalnızca aynı kuruluşun aynı derecelendirme sistemi içinde karşılaştırılır.
- **Karşılaştırma penceresi:**
  - Filtreler: derece/sayı/öneri, öneriler, değişenler, yalnızca A'da, yalnızca B'de, tümü. Ayrıca arama var.
  - Kelime düzeyinde vurgulama; PDF'i ilgili sayfada açan konum bağlantıları.
  - Her fark için inceleme işareti ve karşılaştırmanın inceleme durumu saklanır; aynı PDF'ler aynı işaretleri yeniden getirir.
  - Markdown veya JSON olarak dışa aktarılabilir.
- **Arşiv:** panelin sürüm geçmişinde iki düğme var. İkisi de önce onay ister; hiçbir şey silinmez veya değiştirilmez.
  - "Baskıları ilişkilendir": her baskıyı tarih sırasıyla bir sonrakine bağlar.
  - "Eski baskıları arşivle…": yerini daha yeni bir tam baskıya bırakanları "Kılavuzlar / Arşivlenmiş Kılavuzlar" koleksiyonuna ekler; diğer koleksiyonlarında da kalırlar.
- Veri şeması 6: karşılaştırma inceleme durumu. PDF metni saklanmaz.
- Klinik yorum üretilmez.

## 0.7.0 — 2026-11-30

- **Otomatik kontrol** (Zotero açıkken):
  - Ayarlar → Kılavuz Takibi → "Takip edilen kılavuzları otomatik kontrol et"; 6/12/24/168 saatte bir, varsayılan kapalı.
  - Vakti geçmiş kontrol, Zotero açıldıktan yaklaşık iki dakika sonra başlar. Bir zamanlayıcı her 15 dakikada sırası gelen kontrol olup olmadığına bakar.
- **Her otomatik çalışmada:**
  - Katalog en çok haftada bir yenilenir; bekleme süresindeki kaynaklar atlanır.
  - Takip edilen kılavuzlar kontrol edilir ve durum etiketleri güncellenir.
  - İsteğe bağlı olarak eksik tam metin PDF'leri izinli yollarla eklenir ("Otomatik kontrolden sonra eksik tam metin PDF'leri ekle", varsayılan kapalı).
- **Çakışma yok:** kullanıcının başlattığı katalog güncellemesi, güncelleme kontrolü veya PDF indirme sürerken otomatik çalışma başlamaz, kenara çekilir. Aynı anda tek otomatik çalışma olur.
- **Bekleme süreleri:**
  - Başarısız çalışmadan sonra sonraki deneme 30 dk, 1 sa, 2 sa… sonra yapılır; en çok seçilen aralık kadar beklenir.
  - Kontrolü başarısız olan bir kaynak 6 sa, 12 sa… en çok 7 gün atlanır. Bir kaynağın hatası diğerlerini etkilemez.
  - Bütün kaynakların başarısız olduğu çalışma başarısız sayılır, asla "güncel" sayılmaz.
- **Bildirimler:** her bulgu yalnızca bir kez bildirilir (aday veya belge kimliğiyle hatırlanır).
  - Neler bildirilir: yeni sürüm adayları (puanıyla) ve katalogdaki yeni kılavuzlar.
  - Bir kuruluşun kataloğu ilk kez dolarken, ilgili yayınlar ve düzeltmeler için bildirim yapılmaz.
  - Taslaklar bildirimden çıkarılabilir.
  - İlk otomatik çalışma, daha önce gösterilmiş adayları tekrarlamaz.
  - Üst üste üç başarısız çalışmadan sonra bir kez uyarı çıkar.
- Kontrol geçmişi her otomatik çalışmayı kaydeder. Panel ve ayarlar sayfası sonraki ve son otomatik kontrolü gösterir.
- Veri şeması 5: zamanlayıcı durumu, bildirilmiş kimlikler, kaynak başına hata sayısı. Eski dosyalar taşınır.
- Kapanışta zamanlayıcı durdurulur ve süren otomatik iş iptal edilir.

## 0.6.0 — 2026-11-30

- **Kılavuz Paneli** (Araçlar → Kılavuz Paneli…), Kılavuz Güncellemeleri penceresinin yerini aldı.
  - Sayaç kutuları: takip edilen, ilgilenilmesi gerekenler, güncelleme var, kısmi güncelleme, inceleme gerekli, bilinmiyor, kontrol edilmedi, güncel. Kutuya tıklamak listeyi süzer.
  - Kuruluş filtresi; başlık, konu, kuruluş, DOI/PMID ve aday başlıklarında arama.
- **Tablo** (takip edilen her kılavuz için): durum, takip edilen sürüm, kuruluş, en güçlü bekleyen aday (puan, yıl, tür), son kontrol, son başarılı kontrol (eskiyse vurgulu), kaynak türü.
- **Ayrıntı paneli:**
  - Durum ve gerekçeler.
  - Her aday için §9 kanıt çubukları (kuruluş, konu, tür, başlık, resmî ilişki) ve kaynak kanıtı (sağlayıcı, tarih, bağlantı).
  - Kabul et (onayla) / Reddet / Geri al.
  - Kılavuz ailesinin sürüm geçmişi: bilinen baskılar, düzeltmeler, adaylar, takip edilen kayıt; yerini yenisine bırakan ve kısmi güncellenen baskılar işaretli.
  - Kaynak başına kontrol durumu.
- **Kaynak sorunları** boş sonuçlardan ayrı gösterilir: başarısız veya eksik katalog kontrolleri, hiç kontrol edilmemiş kuruluşlar, yalnızca bağlantı olan kuruluşlar.
- **Kayıt menüsü:** takip edilen kayıtlarda "Kılavuz Sürüm Geçmişini Göster" ve "Resmî Kılavuz Sayfasını Aç". "Kılavuz Güncellemesini Kontrol Et" paneli o kayıtta açar.
- Panel penceresi eklenti kapanınca kapanır. Güncellemelerde kaydırma konumu ve arama imleci korunur.

## 0.5.4 — 2026-11-30

- **Romatoloji:** Türkiye Romatoloji Derneği önerileri (PubMed; Clin Exp Rheumatol ve diğerleri) ve yeni kaynak TLAR (Türkiye Romatizma Araştırma ve Savaş Derneği).
- **"TR uzlaşı" kaynakları:** onkoloji, allerji, geriatri ve nöroloji için yeni PubMed kaynakları. Derneklerinin okunabilir listesi olmayan branşlar için Türkiye'den yayımlanmış uzlaşı/öneri makalelerini başlıktan bulurlar; dernek olmadıkları açıkça belirtilir.
- **Daha sıkı eleme:** kılavuzlar hakkındaki makaleler artık daha sıkı ayıklanıyor: anketler, uyum çalışmaları, maliyet analizleri, retrospektif ve kesitsel çalışmalar.

## 0.5.3 — 2026-11-30

- **Türk Nefroloji Derneği:** "Kılavuz ve Kitaplar" sayfasındaki belgeler eklendi: uzlaşı ve uzman görüşü raporları, KDIGO Türkçe çevirileri, kitaplar ("ilgili" olarak). robots.txt /uploads/ klasörünü kapattığı için PDF'ler bağlantısıyla listelenir, hiç indirilmez.
- **Tam metin PDF:** site robots.txt ile URL'yi kapatıyorsa, DOI/PMID'si olmayan web belgesi için Zotero'nun Bulunabilen PDF'i Bul özelliği kullanılmaz.

## 0.5.2 — 2026-11-30

- **Düzeltme:** kayıt sağ tık menüsü hiç görünmüyordu (Kılavuz Olarak Takip Et, Takibi Bırak, Kılavuz Güncellemesini Kontrol Et, Tam Metin PDF'ini İndir).
  - **Neden:** Zotero 8, eklenti kayıt menülerinde üst düzey ayırıcıya izin vermiyor ve bu yüzden menünün tamamını atıyordu.
  - **Çözüm:** ayırıcı kaldırıldı. Reddedilen menü kaydı artık günlüğe yazılıyor.

## 0.5.1 — 2026-11-30

- **TEMD** (Türkiye Endokrinoloji ve Metabolizma Derneği): dernek sayfasındaki kılavuzlar ve önceki baskıların arşivi, 2009–2026, herkese açık PDF'leriyle (yaklaşık 40 belge). Sayfa belgeleri betikle (`onclick`) açıyor; site okuyucu artık bu tür kartları anlıyor.
- **THBH** (Türk Hipertansiyon ve Böbrek Hastalıkları Derneği): uzlaşı raporları; başlıklar her raporun sayfa başlığından alınıyor.
- **Büyük harfli başlıklar:** Türkçe kurallarla cümle düzenine çevriliyor. "diabetes mellitus" gibi Latince sözcükler ve TEMD gibi kısaltmalar doğru kalıyor. Sınıflandırmada Türkçe büyük harfler (KILAVUZ, TEDAVİ) tanınıyor.
- Bir site aynı dosyaya birden çok sayfadan bağlantı veriyorsa, yılı dosyayla uyuşan başlık korunuyor.
- **Katalog penceresi:** tür filtresi ve koleksiyon seçimi artık Zotero'nun kendi açılır listeleri. HTML açılır listesi seçeneklerini pencerenin üstünde dağınık yazı olarak gösteriyordu.

## 0.5.0 — 2026-11-30 (Faz 5, yayımlanmadı)

- **Güncelleme takibi (§9):** Araçlar → Kılavuz Güncellemeleri… penceresi ve kayıt menüsünde "Kılavuz Güncellemesini Kontrol Et".
  - İlgili kuruluşların kataloğu yenilenir ve Crossref güncelleme/geri çekme bilgisi okunur.
  - Daha yeni belgeler puanlanır: kuruluş, konu, tür, başlık, resmî ilişki.
  - Resmî kanıt yoksa puan en çok 85 olur; yani aday her zaman inceleme ister.
- **Konu eşleştirme:** her kuruluşun kendi başlıklarına göre ağırlıklandırılır. Farklı nitelemeler, seri bölümleri ve daha dar konular yeni sürüm olarak önerilmez.
- **Durumlar ve etiketler:** Güncel, Güncelleme var, İnceleme gerekli (odaklı güncellemeler de buraya düşer), Yerini yenisi aldı (yalnızca kullanıcı tam bir revizyonu kabul edince), Geri çekildi. Başarısız ya da eksik kontrol "bilinmiyor" sayılır, asla güncel değil.
- **Kabul et / Reddet / Geri al** (aday başına):
  - Kabul, yeni sürümü eski kaydın koleksiyonuna ekler ya da var olan kaydı kullanır, iki kaydı ilişkilendirir ve kararı kaydeder.
  - Eski kaydın bilgileri hiç değişmez; otomatik olarak "yerini yenisi aldı" denmez.
- **Tam metin PDF** izinli kaynaklardan, şu sırayla:
  1. Kuruluşun herkese açık PDF'i (robots.txt izin veriyorsa).
  2. PMC Açık Erişim (NLM veri seti, yalnızca açık erişimli makaleler).
  3. Zotero'nun Bulunabilen PDF'i Bul özelliği (Unpaywall, DOI sayfası, kullanıcının çözümleyicileri).

  Katalogdan eklemede, kabul edilen güncellemelerde, takip edilenler için "Eksik PDF'leri indir"de ve kayıt menüsünde kullanılır. Ödeme duvarı hiçbir zaman aşılmaz.

- Veri şeması 4 (3'ten ekleyici taşıma).

## 0.4.0 — 2026-11-30 (Faz 4, yayımlanmadı)

- **Site keşfi:** kılavuzlarını kendi sitelerinde yayımlayan kuruluşlar eklendi: GOLD, GINA, TKD (ulusal kılavuzlar sayfası), TKAD, EKMUD, HİDER (ulusal liste, çoğu Sağlık Bakanlığı belgesi), Türk Yoğun Bakım Derneği. Her kuruluş için veriye dayalı yapılandırma: liste sayfaları, bağlantı deseni, isteğe bağlı tek düzey ayrıntı sayfası, dışlamalar, kılavuz sözcükleri.
- **robots.txt ve hız:**
  - robots.txt her sayfa için okunur ve uyulur; yasaklı liste sayfası hiç çekilmez.
  - PDF yalnızca robots.txt yoluna izin veriyorsa indirmeye sunulur.
  - Her çalışmada istekler arasında 1,5 sn beklenir, yeniden denemeler sınırlıdır; giriş ya da ödeme duvarlı sayfalara gidilmez.
- **Dergileri üzerinden Türk dernekleri (PubMed):** TKD (Anatol J Cardiol / Turk Kardiyol Dern Ars, siteyle birlikte), THD (Turk J Haematol), TGD (Turk J Gastroenterol), TTD (Turk Thorac J / Thorac Res Pract).
- **PubMed'de 24 uluslararası kuruluş daha:** USPSTF, EHA, BSH, ISTH, EASD, ATA, ETA, AACE, ESGE, ECCO, ESPEN, EAACI, WAO, AGS, EuGMS, ESH, HRS, BTS, CHEST, SCCM, AHA ECC, ILAE, IHS, MDS. Canlı kontrol (2026-11-30): 61 kuruluşun hepsi tam; 4.730 kayıt, yaklaşık 3.100'ü kılavuz olarak sınıflandı.
- **DOI/PMID'siz belgeler** (`url:` kimlikleri): Zotero'ya "rapor" kaydı olarak eklenir; yazar kuruluştur, tarih, URL ve dil doldurulur. İzin varsa PDF herkese açık adresten eklenir. "Kütüphanede" tespiti URL ile de yapılır.
- Veri şeması 3 (ekleyici: url, pdfUrl, sourcePage, language); şema 2'den taşıma.
- **Daha sıkı eleme:** kılavuzlar hakkındaki makaleler daha sıkı ayıklanıyor (değerlendirmeler, uyum/doğrulama çalışmaları, "… göre" vb.).
- **Derleme:** aynı sürümün mevcut XPI'sının üzerine artık yazılmaz; geliştirilen sürümü yeniden derlemek için `ZGT_OVERWRITE=1`.
  - Not: 0.3.1 XPI'sı, bu koruma eklenmeden önce yarım bir derlemeyle üzerine yazıldığı için kaldırıldı. 0.4.0, 0.3.1'in bütün özelliklerini içerir.

## 0.3.1 — 2026-11-30

- **Koleksiyona ekleme:** katalogdan eklenen kılavuzlar bir koleksiyona konur. Seçenekler: `Kılavuzlar / Branş / Kuruluş` (varsayılan), yalnızca `Kılavuzlar` ya da koleksiyonsuz. Seçim katalog penceresinin alt çubuğunda, kök adı Ayarlar'da yapılır.
- **Koleksiyonlar:** eksik koleksiyonlar onaydan sonra oluşturulur; aynı adlı mevcut koleksiyonlar yeniden kullanılır. Hiçbir şey yeniden adlandırılmaz, taşınmaz veya silinmez.
- Kütüphanede zaten olan kılavuzlar da seçilip koleksiyona konabilir; yalnızca koleksiyon üyeliği değişir.

## 0.3.0 — 2026-11-30 (Faz 3, yayımlanmadı)

- **Araçlar → Kılavuz Kataloğu… penceresi:**
  - Sayılarıyla branş kenar çubuğu; üst branş alt branşları da kapsar.
  - Uluslararası / Türkiye sekmeleri, kuruluş çipleri (planlananlar kesik çizgili), arama, tür filtresi.
  - İlgili yayınları ve düzeltmeleri gösterme seçenekleri.
- **Liste:** yıl, kuruluş, başlık (PubMed/DOI'yi açar), dergi, tür, durum (kütüphanede, geri çekildi, ilgili, eklendi/başarısız).
- "Kütüphanede" tespiti, Kütüphanem üzerinde DOI/PMID ile yapılır (salt okunur dizin).
- **Seçilenleri ekleme:** Zotero'nun kendi tanımlayıcı aramasıyla eklenir (önce DOI, sonra PMID).
  - Kopyalar atlanır; eklenenler ZGT:Tracked etiketini alır ve otomatik takibe girer.
  - İsteğe bağlı olarak Zotero "Bulunabilen PDF'i Bul" kullanılır.
  - Onay, ilerleme ve durdurma var.
- Yenilemelerde liste kaydırma konumu ve arama odağı korunur.

## 0.2.0 — 2026-11-30 (Faz 2, yayımlanmadı)

- **Kılavuz kataloğu** (docs/CATALOG.md): 14 branş (dahiliye ve alt branşları, kardiyoloji, göğüs hastalıkları, enfeksiyon hastalıkları, yoğun bakım, nöroloji), uluslararası ve Türk grupları, yaklaşık 80 kuruluş.
- **PubMed keşfi:** 27 uluslararası kuruluş için yapılandırıldı ve canlı PubMed'e karşı denendi; diğerleri planlanmış olarak listelendi.
- **İstemciler:**
  - PubMed E-utilities (ESearch/ESummary). İstekler POST ile gider, böylece API anahtarı hiçbir zaman URL'de görünmez.
  - Crossref kayıt sorgusu: güncelleme ve geri çekme ilişkileri.
- **HTTP istemcisi:** zaman aşımı; sunucu başına hız sınırı (NCBI 3/sn, anahtarla 10/sn; Crossref 1/sn); bekleme süreli sınırlı yeniden deneme; 429/Retry-After; bellek içi önbellek.
- **Sınıflandırma** (kurala dayalı):
  - Kılavuz mu, ilgili yayın mı?
  - Belge türü: tam kılavuz, odaklı güncelleme, yönetici özeti, düzeltme, ek, uzlaşı, taslak.
  - Geri çekmeler işaretlenir.
- **Tekilleştirme:** yalnızca aynı PMID/DOI ile yapılır. Ortak kılavuzlar bütün kuruluşlarına bağlanır; paralel yayınlar birleştirilmez.
- **Keşif hizmeti:** sırayla çalışır; bir kuruluşun hatası diğerlerini etkilemez. Eksik sonuçlar işaretlenir, son başarılı kontrol korunur. Çakışma önlenir; iptal edilebilir.
- Veri şeması 2; şema 1'den taşıma; sıkışık JSON.
- **Menü ve ayarlar:**
  - Araçlar menüsü: Kılavuz Kataloğunu Güncelle / İptal, ilerleme penceresi.
  - Ayarlar: isteğe bağlı iletişim e-postası ve NCBI API anahtarı.
- **Testler:** 72 birim testi (gerçek PubMed/Crossref yanıtlarından örnekler). Canlı kontrol için `scripts/live-discovery.ts`.

## 0.1.0 — 2026-11-30 (Faz 1, yayımlanmadı)

- Proje windingwind/zotero-plugin-template'ten oluşturuldu; şablon örnekleri kaldırıldı.
- Eklenti kimliği: Guideline Tracker, `guideline-tracker@example.org`.
- Kayıt sağ tık menüsü: Kılavuz Olarak Takip Et / Kılavuz Takibini Bırak (tek, normal kayıt).
- **Yerel JSON deposu** (şema 1):
  - doğrulama, atomik yazma, `.bak` yedeği;
  - bozuk dosyanın kopyalanması ve kurtarma;
  - daha yeni şemalar için salt okunur kip;
  - tek yazıcı kuyruğu.
- DOI/PMID normalleştirme; libraryId + itemKey ile tekrar takip önleme.
- Yalnızca eklentiye ait `ZGT:Tracked` etiketi; takibi bırakmadan önce onay; kayıtlar hiçbir zaman silinmez.
- Ayarlar: takip açık/kapalı, otomatik kontrol, kontrol aralığı (yalnızca saklanır; zamanlayıcı yok).
- İngilizce ve Türkçe yerelleştirme.
- Normalleştirme, kayıt bilgisi, uygunluk ve depolama için Node birim testleri.
