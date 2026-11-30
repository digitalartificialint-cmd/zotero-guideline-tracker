# Zotero için Kılavuz Takibi (Guideline Tracker)

**English:** [README.md](README.md)

Klinisyenler ve araştırmacılar için bir Zotero eklentisi. Klinik uygulama kılavuzlarını bulur, kütüphanenizdekilerin yeni baskılarını takip eder, eski baskıları korur ve aynı kılavuzun iki baskısı arasında metnin nerede değiştiğini gösterir.

Kılavuzları yorumlamaz, klinik öneri üretmez. Her bulgu kaynağına bağlanır. Onayınız olmadan kütüphanenizde hiçbir şey değiştirilmez veya silinmez.

Sürüm 1.2.0 · Arayüz Türkçe ve İngilizce · Ticari olmayan kullanım için ücretsiz ([lisans](#lisans))

## Neler yapar

- **Kılavuz kataloğu** (Araçlar → Kılavuz Kataloğu…):
  - Branşlar: dahiliye ve yan dalları, kardiyoloji, göğüs hastalıkları, enfeksiyon hastalıkları, yoğun bakım, nöroloji, çocuk ve ergen psikiyatrisi.
  - PubMed'den ve kuruluşların herkese açık sitelerinden otomatik okunan 106 kaynak:
    - 58 uluslararası kuruluş, ör. ESC, ACC/AHA, ADA, KDIGO, IDSA, ERS, ATS, GOLD, GINA, AACAP, AAP;
    - her branş için NICE ve WHO kılavuzları (30 kaynak; PubMed'deki NCBI Bookshelf kayıtlarından okunur);
    - 13 Türk tıp derneği;
    - 5 "TR uzlaşı" kaynağı.
  - 13 kuruluş daha (CDC, NCCN, ERA, bazı Türk dernekleri) yalnızca bağlantı olarak listelenir; nedenleri [docs/CATALOG.md](docs/CATALOG.md)'de.
  - Branş, kuruluş ve belge türüne göre gezilebilir: tam kılavuz, odaklı güncelleme, yönetici özeti, uzlaşı, taslak, düzeltme…
  - Seçilenler kütüphaneye eklenir; yasal olarak erişilebiliyorsa tam metin PDF'iyle birlikte.
- **Güncelleme takibi:**
  - Kayda sağ tık → Kılavuz Olarak Takip Et.
  - Eklenti yeni baskıları, düzeltmeleri ve geri çekmeleri arar; her adayı kanıtı ve puanıyla gösterir.
  - Her adayı siz kabul eder veya reddedersiniz.
  - Taslak veya odaklı güncelleme tam baskının yerine geçmez. Başarısız kontrol "Bilinmiyor" görünür, asla "Güncel" değil.
- **Kılavuz Paneli** (Araçlar → Kılavuz Paneli…):
  - Takip edilen her kılavuzun durumu, bekleyen adaylar, sürüm geçmişi ve kaynakların durumu tek ekranda.
- **Otomatik kontrol** (varsayılan kapalı):
  - 6, 12 veya 24 saatte bir ya da haftada bir; yalnızca Zotero açıkken.
  - Her bulgu bir kez bildirilir.
- **Sürüm karşılaştırma:**
  - İki baskıyı seçin → sağ tık → Kılavuz Sürümlerini Karşılaştır.
  - Değişen paragraflar kelime düzeyinde, sayı/birim değişiklikleri ve öneri derecesi değişiklikleri gösterilir. Her farkın PDF'te sayfasına giden bağlantısı vardır.
  - İnceleme işaretleri saklanır; Markdown veya JSON olarak dışa aktarılabilir.
  - Yalnızca bir baskıda bulunan metin "eşleşmedi" diye gösterilir, asla "kaldırıldı" denmez: metin taşınmış veya yeniden yazılmış olabilir.
  - Öneri dereceleri yalnızca aynı kuruluşun aynı derecelendirme sistemi içinde karşılaştırılır.
- **Arşiv:**
  - Bir kılavuzun baskılarını birbirine "ilgili" olarak bağlar.
  - Yerini yenisine bırakan baskıları "Arşivlenmiş Kılavuzlar" koleksiyonuna da ekler; bulundukları koleksiyonlarda kalırlar.

## Uyumluluk

| Zotero                                          | Platform | Durum                                                                                                                                                                                                                                                         |
| ----------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 10.0.9                                          | macOS    | Geliştirici tarafından kullanıldı: katalog, katalog güncelleme, kılavuz ekleme, sağ tık menüleri. Kılavuz Paneli, otomatik kontrol ve karşılaştırmanın otomatik testleri var, ancak henüz Zotero içinde denenmedi ([docs/RELEASE.tr.md](docs/RELEASE.tr.md)). |
| 8, 9                                            | hepsi    | Kurulabilir (Zotero 8 API'leri gerekir) ama **denenmedi**.                                                                                                                                                                                                    |
| 10                                              | Linux    | Eklentinin Zotero'da açıldığı otomatik testle (CI) doğrulandı; başka bir şey denenmedi.                                                                                                                                                                       |
| 10                                              | Windows  | Kurulabilir ama **denenmedi**. Dosya yolları Zotero'nun platformdan bağımsız API'leriyle kurulur.                                                                                                                                                             |
| Zotero 11 ve sonrası, denenene kadar kurulamaz. |

## Kurulum

1. [Releases](https://github.com/digitalartificialint-cmd/zotero-guideline-tracker/releases) sayfasından `guideline-tracker.xpi` dosyasını indirin. Firefox kullanıyorsanız bağlantıya sağ tık → Bağlantıyı Farklı Kaydet…; yoksa Firefox dosyayı kendine kurmaya çalışır.
2. Zotero'da: Araçlar → Eklentiler → dişli simgesi → **Install Plugin From File…** (Zotero'nun bu menüsünün Türkçe çevirisi yok, İngilizce görünür) → dosyayı seçin.
3. İstenirse Zotero'yu yeniden başlatın. Sonraki sürümler Zotero'nun olağan eklenti güncellemesiyle gelir.

## İlk kullanım

1. Araçlar → **Kılavuz Kataloğu…** → **Kataloğu güncelle**. İlk sefer birkaç dakika sürer.
2. Branş ve kuruluş seçin, istediğiniz kılavuzları işaretleyin → **Zotero'ya ekle**. Eklenenler otomatik takibe girer ve `ZGT:Tracked` etiketini alır.
3. Araçlar → **Kılavuz Paneli…** → **Tümünü kontrol et** yeni baskıları arar. Bir kılavuzu açın, adaylarını kabul edin veya reddedin.
4. İsteğe bağlı: Ayarlar → Kılavuz Takibi → otomatik kontrolü açın.
5. İki baskıyı karşılaştırmak için ikisinde de PDF olmalı: ikisini seçin → sağ tık → **Kılavuz Sürümlerini Karşılaştır**.

## Ağ ve gizlilik

Eklenti yalnızca şunlara bağlanır:

- **NCBI** (PubMed E-utilities, PMC Açık Erişim, PMC kimlik dönüştürücü): arama terimleri ve PubMed numaraları.
- **Crossref**: DOI'ler; güncelleme ve geri çekme bildirimlerini okumak için.
- [docs/CATALOG.md](docs/CATALOG.md)'deki **kuruluş siteleri**: herkese açık kılavuz liste sayfaları ve PDF'ler. robots.txt okunur ve uyulur; giriş ve ödeme duvarı aşılmaz.
- Zotero'nun kendi **Bulunabilen PDF'i Bul** özelliği: Zotero'da ayarladığınız çözümleyicileri kullanır.

Ne gönderilir:

- İstekler Zotero'nun kendi bağlantı altyapısından, Zotero'nun olağan tarayıcı kimliğiyle gider. NCBI isteklerinde ayrıca eklentinin adı bulunur (`tool=zotero-guideline-tracker`).
- **İletişim e-postanız** ve **NCBI API anahtarınız** yalnızca Ayarlar'a girerseniz NCBI ve Crossref'e gönderilir; ikisi de isteğe bağlıdır. API anahtarı hiçbir zaman günlüğe yazılmaz.
- Kütüphane içeriği, notlar ve PDF'ler hiçbir yere gönderilmez.
- Karşılaştırmada PDF metni Zotero'nun kendi PDF okuyucusuyla bilgisayarınızda okunur.
- Yapay zekâ bileşeni ve kullanım istatistiği yoktur.

## Telif ve kullanım

- Eklenti kılavuz metni içermez. Katalogda yalnızca künye bilgisi bulunur: başlık, tarih, DOI/PMID ve bağlantı.
- PDF'ler yalnızca yayıncının veya kuruluşun ücretsiz sunduğu yerden ya da sizin kurum erişiminizle indirilir; yalnızca kendi kütüphanenize ve kişisel kullanımınız için.
- **PDF'lerin telif hakkı yayıncıya veya kuruluşa aittir.** Herkese açık gruplarda, web sitelerinde veya toplu e-postayla paylaşmak telif hakkını ihlal edebilir; önce belgenin lisansına bakın.
- Eklenti robots.txt'ye uyar, ancak sitelerin kullanım koşullarını otomatik denetleyemez.
- Kuruluş adları yalnızca kaynağı belirtmek için kullanılır; eklentinin hiçbir kuruluşla bağı yoktur.

## Verileriniz

- **Saklama:** takip bilgileri `<Zotero veri dizini>/guideline-tracker/tracker.json` dosyasında tutulur.
  - Yazma atomiktir; önceki sürüm `tracker.json.bak` olarak saklanır.
  - Bozuk dosya kenara kopyalanır (`tracker.json.corrupt-…`) ve yedek geri yüklenir.
  - Eklentinin daha yeni bir sürümünün yazdığı dosyanın üzerine yazılmaz.
- **Senkronizasyon:** bu dosya Zotero senkronizasyonuyla bilgisayarlar arasında **taşınmaz**. Kayıtlar, etiketler ve koleksiyonlar her zamanki gibi senkronize olur.
- **Eklentiyi kaldırma:** kütüphaneniz değişmez; kayıtlar, PDF'ler, koleksiyonlar ve `ZGT:*` etiketleri yerinde kalır.
  - Etiketleri kaldırmak için Zotero'nun etiket seçicisinden silin.
  - Takip verisini silmek için Zotero veri dizinindeki `guideline-tracker` klasörünü silin.

## Sınırlar

- **Eşleştirme:** yeni bir belgenin aynı kılavuzun yeni baskısı olup olmadığına kurallar karar verir (kuruluş, konu, belge türü, başlık, resmî bağlantı); bir insan değil.
  - Resmî bağlantı (Crossref güncelleme ilişkisi) yoksa aday her zaman sizin onayınızı bekler.
  - NICE ve WHO bir kılavuzu yerinde güncelleyebilir: yeni sürüm çoğunlukla aynı PubMed kaydında yeni bir tarihle kalır, bu yüzden yeni baskı olarak gösterilmeyebilir. Son güncellemeyi NICE sayfasından kontrol edin.
- **Kaynaklar:** bazı dernek siteleri otomatik okunamıyor. Bunlar üye girişi istiyor, listeyi JavaScript ile yüklüyor ya da robots.txt ile kapalı. Bunlar "yalnızca bağlantı" olarak duruyor; ayrıntı [docs/CATALOG.md](docs/CATALOG.md)'de.
- **Karşılaştırma:**
  - Tablolar satır satır metin olarak karşılaştırılır.
  - Metin katmanı olmayan taranmış PDF'ler karşılaştırılamaz; eklenti bunu açıkça yazar.
  - Derece tanıma yaygın sistemleri kapsar (ESC, ACC/AHA, GRADE, öneri sınıfı/kanıt düzeyi); alışılmadık gösterimleri kaçırabilir.
  - Öneriler hasta grubu, müdahale ve sonlanıma göre eşleştirilmez.
- **Zamanlama:** kontroller yalnızca Zotero açıkken çalışır.

## Belgeler

- [CHANGELOG.tr.md](CHANGELOG.tr.md): sürüm sürüm değişiklikler.
- [docs/CATALOG.md](docs/CATALOG.md): kuruluşlar ve kaynaklar.
- [docs/RELEASE.tr.md](docs/RELEASE.tr.md): test raporu ve yayın kontrol listesi.
- [docs/MANUAL-TESTS.md](docs/MANUAL-TESTS.md): elle test listesi.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): derleme, geliştirme profili, testler.
- [AGENTS.md](AGENTS.md): tam spesifikasyon.
- [TASKS.tr.md](TASKS.tr.md): uygulama durumu.

## Lisans

1.1.0 sürümünden itibaren **PolyForm Noncommercial License 1.0.0** ([LICENSE](LICENSE)). Lisansın bağlayıcı metni İngilizcedir; aşağısı özettir.

- **Serbest:**
  - Kişisel kullanım: öğrenim, araştırma, hobi.
  - Ticari olmayan kurumların kullanımı: üniversiteler ve diğer eğitim kurumları, kamu araştırma kurumları, kamu sağlığı ve güvenliği kuruluşları, hayır kurumları ve devlet kurumları. Kurumun nasıl finanse edildiği fark etmez.
  - Bu amaçlarla değiştirip paylaşmak; lisans metni ve `Required Notice:` satırı korunarak.
- **Yasak:** her türlü ticari kullanım. Buna şunlar girer: eklentiyi veya değiştirilmiş sürümünü satmak, ücretli bir ürüne ya da hizmete koymak, şirketlerin ve kâr amaçlı kurumların kullanımı (özel hastaneler ve muayenehaneler dahil).
- **Ticari kullanım:** telif sahibinden ayrı, yazılı bir lisans gerekir; [Issues](https://github.com/digitalartificialint-cmd/zotero-guideline-tracker/issues) üzerinden sorabilirsiniz.
- **Eski sürümler:** **1.0.0** ve öncesi AGPL-3.0-or-later ile yayımlandı; o kopyalar o lisansla kalır.
- **İçindeki kod:** eklentinin içinde [zotero-plugin-toolkit](https://github.com/windingwind/zotero-plugin-toolkit) (MIT) bulunur; kendi lisansı geçerlidir. Ayrıntı [addon/THIRD-PARTY-NOTICES.txt](addon/THIRD-PARTY-NOTICES.txt)'de.
- **Derleme aracı:** [zotero-plugin-scaffold](https://github.com/zotero-plugin-dev/zotero-plugin-scaffold) yalnızca derlemede kullanılır, eklentinin parçası değildir.

Bu bir hukuki görüş değildir.
