# Elle test listesi

Zotero içinde, **ayrı geliştirme profilinde** ([DEVELOPMENT.md](DEVELOPMENT.md)) yapılır. Takip ve katalog (0.1–0.4):

1. Bir dergi makalesine sağ tık → Track as Guideline → başarı bildirimi, `ZGT:Tracked` etiketi.
2. Aynı kayıtta menüde artık yalnızca Stop Tracking görünür.
3. Zotero'yu yeniden başlat → kayıt hâlâ takipli; `tracker.json` içinde kayıt var.
4. Stop Tracking → onay penceresi → İptal: değişiklik yok; Tamam: etiket kalkar, kayıt kütüphanede durur.
5. Not veya ek dosya seçiliyken menü öğeleri görünmez; çoklu seçimde görünmez.
6. `tracker.json` içeriğini bozup yeniden başlat → uyarı, `.corrupt-*` kopyası, `.bak` geri yüklenir.
7. Ayarlar → Guideline Tracker: üç ayar kaydedilir ve yeniden açılınca korunur.
8. Salt okunur grup kütüphanesinde takip: kayıt takip edilir, etiket eklenemediği bildirilir.
9. Araçlar → Kılavuz Kataloğunu Güncelle: ilerleme penceresi kuruluşları sayar; sonunda özet çıkar; `tracker.json` içinde `discovered` ve `organizationChecks` dolar.
10. Güncelleme sürerken Araçlar menüsünde İptal görünür ve çalışır; ikinci güncelleme başlatılamaz.
11. İnternet kapalıyken güncelleme: kuruluşlar başarısız raporlanır, önceki sonuçlar silinmez.
12. Araçlar → Kılavuz Kataloğu…: branş/grup/kuruluş/arama filtreleri çalışır; Türkiye sekmesinde açıklama görünür.
13. Kütüphanede olan bir kılavuz “✓ Kütüphanede” ve işaretlenemez.
14. 2–3 kılavuz seç → ekle: onay, ilerleme, sonuç; kayıtlar Kütüphanem'de, etiketli; PDF varsa ekli. Aynıları tekrar eklenemez.

Güncelleme takibi (0.5.0):

15. Kılavuz Paneli… açılır; Tümünü kontrol et → ilerleme, sonunda özet; durum etiketleri (`ZGT:Current`, `ZGT:UpdateAvailable`, `ZGT:ReviewRequired`) kayıtlarda görünür.
16. Bir adayı Kabul et → onay → yeni kayıt eski kaydın koleksiyonunda, PDF'li (bulunabildiyse), iki kayıt İlgili bölümünde birbirine bağlı; pencere başa atlamaz.
17. Reddet / Geri al: durum ve etiket buna göre değişir; yeniden kontrolde karar korunur.
18. Eksik PDF'leri indir: ilerleme, sonunda kaç PDF eklendiği; ödeme duvarlı kayıtlarda PDF eklenmez, kayıt bozulmaz.
19. İnternet kapalıyken kontrol: durumlar “Bilinmiyor”, hiçbir kayıt “Güncel” işaretlenmez.

Kılavuz Paneli (0.6.0):

20. Araçlar → Kılavuz Paneli…: sayaç kutuları doğru; kutuya tıklayınca liste süzülür; kuruluş seçimi ve arama çalışır; hiç takip yoksa açıklama ve Katalog… düğmesi görünür.
21. Bir satır seç → ayrıntı: gerekçeler, aday kanıt çubukları, kaynak kanıtı bağlantısı, sürüm geçmişi; çift tık kaydı Zotero'da gösterir.
22. Kabul et / Reddet / Geri al panelden çalışır; liste ve ayrıntı kaydırma konumu korunur, arama kutusu odağını kaybetmez.
23. Takip edilen kayda sağ tık → Kılavuz Sürüm Geçmişini Göster (panel o kayıtta açılır) ve Resmî Kılavuz Sayfasını Aç (tarayıcıda açılır). Takip edilmeyen kayıtta bu iki seçenek görünmez.
24. Bir kuruluşun kataloğu başarısızsa Kaynak sorunları şeridinde görünür; o kuruluşun kılavuzları “Bilinmiyor”.
25. Zotero'yu kapat veya eklentiyi devre dışı bırak: panel penceresi kapanır, hata yok.

Otomatik kontrol (0.7.0):

26. Ayarlar → Kılavuz Takibi: otomatik kontrolü aç; ayarlar sayfasının altında “Otomatik kontrol: bir sonraki uyanışta” yazısı görünür. Yaklaşık 2–15 dakika içinde ilerleme penceresi çıkmadan kontrol yapılır; sonra Kılavuz Paneli'nde son otomatik kontrol zamanı görünür.
27. Yeni aday varsa bildirim çıkar; Zotero'yu yeniden başlatınca aynı aday tekrar bildirilmez.
28. Bildirimleri kapat: yeni bulgu bildirilmez; tekrar açınca eski bulgular da bildirilmez.
29. Elle “Tümünü kontrol et” çalışırken otomatik kontrol başlamaz; otomatik kontrol sürerken elle kontrol “zaten çalışıyor” der.
30. İnternet kapalıyken: otomatik kontrol başarısız sayılır, 30 dk sonra tekrar denenir; durumlar “Bilinmiyor” olur; 3. başarısızlıkta tek uyarı.
31. Otomatik kontrol sürerken Zotero'yu kapat veya eklentiyi devre dışı bırak: hata yok, yarım kontrol kaydedilmez.
32. Eski sürümden gelen `tracker.json` açılır (şema 5'e geçer), takip listesi ve adaylar korunur.

Karşılaştırma ve arşiv (0.8.0):

33. PDF'i olan iki baskıyı (ör. ATA 2015 ve 2025) seç → sağ tık → Kılavuz Sürümlerini Karşılaştır: ilerleme penceresi, sonra karşılaştırma penceresi; eski baskı A tarafında.
34. Bir farkın konum bağlantısına tıkla: PDF o sayfada açılır. Basılı sayfa numarası PDF sayfasından farklıysa ikisi de yazılır.
35. Filtreler, arama ve “İncelenenleri gizle” çalışır; liste başa atlamaz.
36. Birkaç farkı “incelendi” işaretle, durumu “inceleniyor” yap; pencereyi kapatıp aynı karşılaştırmayı yeniden aç: işaretler duruyor.
37. Markdown ve JSON olarak kaydet: dosyalar açılır, konumlar ve inceleme işaretleri içinde.
38. Taranmış (metinsiz) bir PDF ile karşılaştır: “metin katmanı yok” uyarısı, sessiz boş sonuç değil. PDF'i olmayan kayıtta menü görünmez veya “PDF yok” der.
39. Farklı kuruluşlardan iki kılavuz: dereceler “karşılaştırılamaz” diye gösterilir.
40. Kılavuz Paneli → Sürüm geçmişi: Karşılaştır, Baskıları ilişkilendir (onaydan sonra İlgili bölümünde görünür), Eski baskıları arşivle (onaydan sonra Arşivlenmiş Kılavuzlar koleksiyonunda; eski koleksiyonlarında da duruyor).
41. Zotero'yu kapat: karşılaştırma penceresi kapanır, hata yok.

Klavye ve erişilebilirlik (1.0.0):

42. Katalog: Tab ile branş listesine, kuruluş çiplerine, tabloya ve alt çubuğa gidilebiliyor; branş satırı Enter/Boşluk ile seçiliyor; odak çerçevesi görünüyor; seçimden sonra odak aynı öğede kalıyor.
43. Kılavuz Paneli: satıra Tab ile gelinip Enter ile seçiliyor; ↑/↓ önceki/sonraki satırı seçiyor ve görünür tutuyor; seçili satırda Enter kaydı Zotero'da gösteriyor. Sayaç kutuları ve “Zotero'da göster / Karşılaştır” bağlantıları klavyeyle çalışıyor.
44. Karşılaştırma: filtre düğmeleri, arama, “incelendi” kutuları ve konum bağlantıları klavyeyle çalışıyor; işaretten sonra odak kaybolmuyor.
45. macOS VoiceOver (Cmd+F5) açıkken arama kutuları ve açılır listeler adlarıyla okunuyor.

Sürüm öncesi kısa deneme (her yayında):

46. XPI'yı temiz bir geliştirme profiline kur → Zotero'yu yeniden başlat → Araçlar menüsünde Kılavuz Kataloğu… ve Kılavuz Paneli… var; Hata Konsolu'nda (Araçlar → Geliştirici) Guideline Tracker hatası yok.
47. Eski sürümün `tracker.json` dosyasıyla aç: takip listesi, adaylar ve karşılaştırma işaretleri korunuyor.
48. Eklentiyi devre dışı bırak, sonra kaldır: açık pencereler kapanıyor; kütüphanedeki kayıtlar, koleksiyonlar ve PDF'ler duruyor.
