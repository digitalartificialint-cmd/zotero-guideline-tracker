# Kılavuz kataloğu — kapsam (taslak v1)

Katalog, **branş → kuruluş → kılavuz** hiyerarşisidir. Her kuruluş iki gruptan birindedir:

- **INT** — Uluslararası kabul görmüş kılavuzlar
- **TR** — Türkiye kılavuzları

Bu liste başlangıç kapsamıdır, tam liste iddiası taşımaz. Her kuruluşun güncel resmî adresi, erişim koşulları, yayın kanalı (dergi/DOI veya yalnızca site) ve PDF izni, o kuruluşun adaptörü yazılırken doğrulanır. Doğrulanmamış kuruluş UI'da `doğrulanmadı` olarak görünür.

Keşif yöntemi kısaltmaları:

- **PM** — PubMed sorgusu (dergi + kuruluş + guideline yayın türü); DOI/PMID ile içe aktarılır
- **SITE** — resmî site adaptörü (DOI yoksa)
- **LINK** — yalnızca bağlantı; giriş/abonelik gerektiren, indirilemeyen kaynak

Beklenen yöntemler aşağıda tahmindir; doğrulanınca güncellenir.

## Durum (0.4.0, canlı kontrol 2026-11-30)

- **Çalışıyor — PubMed (53 INT):** ESC, ACC/AHA, ADA, Endocrine Society, KDIGO, ASH, ELN, EASL, AASLD, ACG, AGA, EULAR, ACR, ESMO, ASCO, ERS, ATS, IDSA, ESCMID, SSC, ESICM, ERC, AHA/ASA, ESO, EAN, AAN, ACP, USPSTF (JAMA tavsiye bildirgeleri), EHA, BSH, ISTH, EASD, ATA, ETA, AACE, ESGE, ECCO, ESPEN, EAACI, WAO, AGS, EuGMS, ESH, HRS, BTS, CHEST, SCCM, AHA ECC, ILAE, IHS, MDS.
- **Çalışıyor — SITE:** GOLD, GINA (INT); TKD ulusal kılavuzlar sayfası, TKAD, EKMUD, HİDER (ulusal liste; çoğu Sağlık Bakanlığı belgesi), Türk Yoğun Bakım Derneği (TR).
- **Çalışıyor — dergi üzerinden PubMed (TR):** TKD (Anatol J Cardiol, Turk Kardiyol Dern Ars), THD (Turk J Haematol), TGD (Turk J Gastroenterol), TTD (Turk Thorac J / Thorac Res Pract).
- **Çalışıyor — NICE (1.2.0):** NICE sitesinin içerik sendikasyonu lisans istediği için site okunmuyor; kılavuzlar PubMed'deki NCBI Bookshelf kitap kayıtlarından alınıyor. Her branş için başlık kelimeleriyle süzülen bir NICE kaynağı (`int.nice-<branş>`).
- **Çalışıyor — WHO (1.2.0):** NICE gibi NCBI Bookshelf kayıtlarından, her branş için aynı başlık süzgeçleriyle (`int.who-<branş>`); yalnızca İngilizce, yalnızca WHO/PAHO yayıncılı kayıtlar.
- **Kapsam dışı:** CADDRA (kılavuzları satılıyor ya da yalnızca üyelere açık); eklenmedi.
- **Henüz yalnızca bağlantı:** CDC, NCCN, ERA; TİHUD (liste robots.txt ile kapalı `/api/` adresinden geliyor), Türk Nöroloji D. (kılavuz sayfaları üye girişi istiyor), KLİMİK ve TÜSAD (kılavuz listesi yok), TTOD ve TRD (kılavuz sayfası yok), AID, Akademik/Türk Geriatri (çoğu hasta broşürü), TARD (dinamik arama sayfası), Sağlık Bakanlığı (kısmen HİDER üzerinden). Bu derneklerin dergileri PubMed'de neredeyse yok. TEMD ve THBH 0.5.1'de, Türk Nefroloji D. 0.5.3'te eklendi. 1.2.0: çocuk ve ergen psikiyatrisi — AACAP, AAP (yalnızca ruh sağlığı), ESCAP, WFADHD, APA PubMed'den; “TR uzlaşı — çocuk ve ergen psikiyatrisi”. 0.5.4: TRD ve TLAR önerileri PubMed'den; onkoloji, allerji, geriatri ve nöroloji için “TR uzlaşı” PubMed kaynakları (dernek değil).

Aşağıdaki tablolardaki "Yöntem" sütunu ilk plandır; güncel durum bu bölümdedir.

## Dahiliye (genel)

| Grup | Kuruluş                                          | Yöntem |
| ---- | ------------------------------------------------ | ------ |
| INT  | ACP — American College of Physicians             | PM     |
| INT  | NICE                                             | SITE   |
| INT  | WHO                                              | SITE   |
| INT  | USPSTF                                           | SITE   |
| TR   | TİHUD — Türkiye İç Hastalıkları Uzmanlık Derneği | SITE   |
| TR   | T.C. Sağlık Bakanlığı rehberleri                 | SITE   |

## Dahiliye alt branşları

### Hematoloji

| Grup | Kuruluş                               | Yöntem                      |
| ---- | ------------------------------------- | --------------------------- |
| INT  | ASH                                   | PM                          |
| INT  | EHA                                   | PM                          |
| INT  | ELN — European LeukemiaNet            | PM                          |
| INT  | BSH — British Society for Haematology | PM                          |
| INT  | ISTH                                  | PM                          |
| INT  | NCCN                                  | LINK                        |
| TR   | THD — Türk Hematoloji Derneği         | SITE (+PM: Turk J Haematol) |

### Endokrinoloji ve Metabolizma

| Grup | Kuruluş                                             | Yöntem |
| ---- | --------------------------------------------------- | ------ |
| INT  | ADA — Standards of Care                             | PM     |
| INT  | EASD                                                | PM     |
| INT  | Endocrine Society                                   | PM     |
| INT  | ATA                                                 | PM     |
| INT  | ETA — European Thyroid Association                  | PM     |
| INT  | AACE                                                | PM     |
| TR   | TEMD — Türkiye Endokrinoloji ve Metabolizma Derneği | SITE   |

### Gastroenteroloji ve Hepatoloji

| Grup | Kuruluş                                     | Yöntem                           |
| ---- | ------------------------------------------- | -------------------------------- |
| INT  | AGA                                         | PM                               |
| INT  | ACG                                         | PM                               |
| INT  | ESGE                                        | PM                               |
| INT  | ECCO                                        | PM                               |
| INT  | EASL                                        | PM                               |
| INT  | AASLD                                       | PM                               |
| INT  | ESPEN                                       | PM                               |
| TR   | TGD — Türk Gastroenteroloji Derneği         | SITE (+PM: Turk J Gastroenterol) |
| TR   | TKAD — Türk Karaciğer Araştırmaları Derneği | SITE                             |

### Nefroloji

| Grup | Kuruluş                                           | Yöntem    |
| ---- | ------------------------------------------------- | --------- |
| INT  | KDIGO                                             | PM + SITE |
| INT  | ERA — European Renal Association                  | PM        |
| TR   | Türk Nefroloji Derneği                            | SITE      |
| TR   | Türk Hipertansiyon ve Böbrek Hastalıkları Derneği | SITE      |

### Romatoloji

| Grup | Kuruluş                          | Yöntem |
| ---- | -------------------------------- | ------ |
| INT  | EULAR                            | PM     |
| INT  | ACR                              | PM     |
| TR   | TRD — Türkiye Romatoloji Derneği | SITE   |

### Tıbbi Onkoloji

| Grup | Kuruluş                            | Yöntem |
| ---- | ---------------------------------- | ------ |
| INT  | ESMO                               | PM     |
| INT  | ASCO                               | PM     |
| INT  | NCCN                               | LINK   |
| TR   | TTOD — Türk Tıbbi Onkoloji Derneği | SITE   |

### Allerji ve İmmünoloji

| Grup | Kuruluş                                                | Yöntem |
| ---- | ------------------------------------------------------ | ------ |
| INT  | EAACI                                                  | PM     |
| INT  | WAO                                                    | PM     |
| TR   | AID — Türk Ulusal Allerji ve Klinik İmmünoloji Derneği | SITE   |

### Geriatri

| Grup | Kuruluş                                       | Yöntem |
| ---- | --------------------------------------------- | ------ |
| INT  | AGS — American Geriatrics Society (Beers vb.) | PM     |
| INT  | EuGMS                                         | PM     |
| TR   | Akademik Geriatri Derneği                     | SITE   |
| TR   | Türk Geriatri Derneği                         | SITE   |

## Kardiyoloji

| Grup | Kuruluş                                | Yöntem                       |
| ---- | -------------------------------------- | ---------------------------- |
| INT  | ESC                                    | PM + SITE                    |
| INT  | ACC/AHA                                | PM                           |
| INT  | ESH — European Society of Hypertension | PM                           |
| INT  | HRS                                    | PM                           |
| TR   | TKD — Türk Kardiyoloji Derneği         | SITE (+PM: Anatol J Cardiol) |

## Göğüs Hastalıkları

| Grup | Kuruluş                                       | Yöntem                    |
| ---- | --------------------------------------------- | ------------------------- |
| INT  | GOLD                                          | SITE                      |
| INT  | GINA                                          | SITE                      |
| INT  | ERS                                           | PM                        |
| INT  | ATS                                           | PM                        |
| INT  | BTS                                           | PM                        |
| INT  | CHEST (ACCP)                                  | PM                        |
| TR   | TTD — Türk Toraks Derneği                     | SITE (+PM: Turk Thorac J) |
| TR   | TÜSAD — Türkiye Solunum Araştırmaları Derneği | SITE                      |

## Enfeksiyon Hastalıkları

| Grup | Kuruluş                                | Yöntem |
| ---- | -------------------------------------- | ------ |
| INT  | IDSA                                   | PM     |
| INT  | ESCMID                                 | PM     |
| INT  | CDC                                    | SITE   |
| INT  | WHO                                    | SITE   |
| INT  | Surviving Sepsis Campaign (SCCM/ESICM) | PM     |
| TR   | KLİMİK                                 | SITE   |
| TR   | EKMUD                                  | SITE   |
| TR   | HİDER — Hastane İnfeksiyonları Derneği | SITE   |
| TR   | T.C. Sağlık Bakanlığı rehberleri       | SITE   |

## Yoğun Bakım

| Grup | Kuruluş                                           | Yöntem |
| ---- | ------------------------------------------------- | ------ |
| INT  | SCCM                                              | PM     |
| INT  | ESICM                                             | PM     |
| INT  | Surviving Sepsis Campaign                         | PM     |
| INT  | ERC — European Resuscitation Council              | PM     |
| INT  | AHA ECC (resüsitasyon)                            | PM     |
| TR   | Türk Yoğun Bakım Derneği                          | SITE   |
| TR   | TARD — Türk Anesteziyoloji ve Reanimasyon Derneği | SITE   |

## Nöroloji

| Grup | Kuruluş                              | Yöntem |
| ---- | ------------------------------------ | ------ |
| INT  | AAN                                  | PM     |
| INT  | EAN                                  | PM     |
| INT  | AHA/ASA (inme)                       | PM     |
| INT  | ESO — European Stroke Organisation   | PM     |
| INT  | ILAE                                 | PM     |
| INT  | IHS — International Headache Society | PM     |
| INT  | MDS — Movement Disorder Society      | PM     |
| TR   | Türk Nöroloji Derneği                | SITE   |

## Çocuk ve Ergen Psikiyatrisi

1.2.0'da eklendi (klinisyen isteği, 2026-11-30).

| Grup | Kuruluş                                                                    | Yöntem |
| ---- | -------------------------------------------------------------------------- | ------ |
| INT  | AACAP — American Academy of Child and Adolescent Psychiatry                | PM     |
| INT  | AAP — American Academy of Pediatrics (yalnızca ruh sağlığı)                | PM     |
| INT  | ESCAP — Eur Child Adolesc Psychiatry'deki Avrupa kılavuzları (ESSTS, EAGG) | PM     |
| INT  | WFADHD — World Federation of ADHD                                          | PM     |
| INT  | APA — American Psychiatric Association (çoğu erişkin)                      | PM     |
| INT  | NICE (NCBI Bookshelf üzerinden)                                            | PM     |
| INT  | WHO (NCBI Bookshelf üzerinden; mhGAP dahil)                                | PM     |
| TR   | TR uzlaşı — çocuk ve ergen psikiyatrisi (PubMed)                           | PM     |

## Kurallar

- Kuruluş kimlikleri benzersiz ve gruplu olmalı: `int.esc`, `tr.tkd`. Kısaltma çakışmaları var (Türk **N**efroloji / Türk **N**öroloji Derneği ikisi de "TND"); kimlik olarak `tr.nefroloji` ve `tr.noroloji` kullan.
- Bir kuruluş birden çok branşta yer alabilir (WHO, SSC, Sağlık Bakanlığı, NCCN). Katalogda kuruluş bir kez tanımlanır, branşlara referansla bağlanır.
- Ortak kılavuzlar (ör. ACC/AHA/HRS, ESC/ERS) tek belge olarak tutulur, tüm ilgili kuruluşlara bağlanır.
- TR grubu kılavuzların çoğu DOI'siz PDF'tir. Site adaptörü kırılırsa sonuç `review-required` olur, "kılavuz yok" denmez.
- PDF yalnızca açık erişim, kurumsal erişim (Zotero'nun kendi PDF bulucusu) veya kuruluşun indirmeye izin verdiği adresten alınır. LINK kaynaklarında indirme yapılmaz.
