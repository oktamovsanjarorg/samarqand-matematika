# Regressiya auditi: redesign (R-01..R-13) oldidan va keyin

Sana: 2026-12-19. Asos: `0af9262` (redesign oldidan oxirgi `main`) va `3cb2e68` (#407, redesign) + undan keyingi `main`.
Vazifa: oldin ishlagan, endi yoʻq boʻlib qolgan yoki topib boʻlmaydigan funksiyalarni topish.

## Usul

1. **API chaqiruvlari**: eski va yangi `apps/admin` hamda `apps/miniapp` dagi barcha `api.get/post/put/patch/delete` yoʻllari chiqarildi va solishtirildi.
   Natija: admin'da faqat `GET /admin/mocks` roʻyxati (toʻgʻridan-toʻgʻri `/tests` roʻyxatiga qoʻshilgan, `TestList.tsx` ishlatadi), mini-app'da yoʻqolgan endpoint yoʻq.
   Yangi endpoint'lar qoʻshilgan (billing-options, draft-photos, parent-invite va h.k.). **Yoʻqolgan funksiya belgisi yoʻq.**
2. **Matnlar**: ikkala daraxtdagi koʻrinadigan oʻzbekcha matnlar solishtirildi (admin ~300, mini-app ~290 yoʻqolgan matn). Har biri qidirildi: koʻpchiligi qayta nomlangan yoki boshqa joyga koʻchgan.
3. **Jonli tekshiruv**: lokal stek (API + Mini App + admin) + Playwright, 390 va 1440 kenglikda. Rollar: ustoz, yordamchi, oʻquvchi, ota-ona. Ustozda 25 ga yaqin sahifa, oʻquvchi va ota-onada 12 va 6 ekran; matn va skrinshot olindi.
4. E2E: redesign `e2e/` dan test oʻchirmagan; 15 ta test nomi oʻzgargan yoki qayta yozilgan (qarang «Oʻzgargan oqimlar»).

## Natija jadvali

Belgilar: **Joyi oʻzgardi** = topish mumkin, lekin boshqa joyda; **Yoʻqoldi** = endi yoʻq; **Dizayn** = ataylab oʻzgargan, Sanjar qarori kerak.

| #   | Qayer                                                   | Nima edi                                                                                                                                                                                    | Hozir                                                                                                                                                                                    | Holat                   | Muhimligi |
| --- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- | --------- |
| 1   | Admin: oʻquvchi sahifasi, tablar                        | «Davomat», «Toʻlov», «Ota-ona» tabida qizil nuqta: shu boʻlimda ish bor (3+ kelmagan, toʻlamagan, kutayotgan ota-ona)                                                                       | Tab nomlari toza, nuqta yoʻq. Holat «Umumiy» tabdagi bloklarda                                                                                                                           | Yoʻqoldi (Dizayn)       | Oʻrta     |
| 2   | Admin: oʻquvchilar roʻyxati, telefon qatori             | Har qatorda teglar: telefon, ota-ona, bot, toʻlov, davomat 30 kun, «oxirgi kirgan»                                                                                                          | Telefonda bitta belgi (faqat muammo boʻlsa). Kompyuterda jadval ustunlari: guruh, telefon, davomat, toʻlov. «Oxirgi kirgan» faqat kartada                                                | Dizayn (R-08 panel-07)  | Oʻrta     |
| 3   | Admin: guruh → Oʻquvchilar                              | Belgilar ota-ona/bot                                                                                                                                                                        | Qaytarilgan (#431, t1219-071106)                                                                                                                                                         | Tiklangan               | Yuqori    |
| 4   | Ota-ona ilovasi                                         | Haftalik koʻrinish: «Shu hafta 80%, 60% dan 80% ga oshdi», oldingi/keyingi hafta, kundalik varagʻi (kun boʻyicha davomat+vazifa+test), «Oylik» va «Butun davr» almashgich, oʻsish ustunlari | Umumiy (shu oy panjara, oxirgi dars, oxirgi test), Testlar (oylar boʻyicha oʻrtacha), Davomat, «Oylar» (butun davr). Haftalik taqqoslash va «oshdi/tushdi» yoʻq (BR-PA02 haftalik qismi) | Yoʻqoldi (Dizayn)       | Yuqori    |
| 5   | Oʻquvchi ilovasi: Profil                                | Yutuqlar, «Eng uzun seriya», oxirgi 30 kun faollik kartasi, maktab kartasi                                                                                                                  | Yutuqlar va joriy seriya (Achievements); «Eng uzun seriya» va 30 kunlik faollik kartasi yoʻq                                                                                             | Yoʻqoldi (kichik)       | Past      |
| 6   | Oʻquvchi ilovasi: Bosh sahifa                           | Tavsiyalar («Takrorlash kerak», «Eng zaif boʻlim»), Xatolar kartasi, «Davom ettiring»                                                                                                       | «Bugun»: kirish qadamlari, oxirgi dars, davomat, AI. Xatolar va tavsiyalar «Natijalar → Review» va «Mashq» ichida                                                                        | Joyi oʻzgardi           | Past      |
| 7   | Admin: Ota-onalar (ulanishlar tarixi)                   | Menyuda alohida «Ota-onalar»                                                                                                                                                                | Menyuda yoʻq; kutayotganlari «Koʻrib chiqish» navbatida, tasdiqlangan/rad etilgani faqat roʻyxatdagi ota-ona qatori orqali ochiladi (`/parents`)                                         | Joyi oʻzgardi           | Past      |
| 8   | Admin: Davomat, Offline testlar, Haftalik/Mock roʻyxati | Alohida menyu boʻlimlari                                                                                                                                                                    | «Guruhlar» (davomat), «Testlar» (hammasi bitta roʻyxatda), eski manzillar yoʻnaltiriladi                                                                                                 | Joyi oʻzgardi (ataylab) | —         |
| 9   | Admin: statistika                                       | «Eng koʻp xato qilingan savollar»                                                                                                                                                           | «Eng qiyin savollar» (offline test), «Har savol»                                                                                                                                         | Qayta nomlangan         | —         |
| 10  | Admin: Kontent (kurs/dars/savol)                        | `/content` menyuda yoʻq edi (ruxsat ichida)                                                                                                                                                 | Oʻsha holat                                                                                                                                                                              | Oʻzgarmagan             | —         |
| 11  | Mini-app: toʻliq ekran tugmasi                          | Mavjud                                                                                                                                                                                      | #405 va #421 da qaytarilgan                                                                                                                                                              | Tiklangan               | —         |

## Oʻzgargan oqimlar (tekshirildi, ishlaydi)

Ustoz: bosh sahifa (Bugun, kutayotgan ishlar, faollik, tushum), guruhlar (Davomat, Oʻquvchilar, Natijalar, Sozlash, oylik jadval, Excel/PDF), oʻquvchilar (filtr, qidiruv, saralash, yuklab olish, ota-onalar, ko'rib chiqish), oʻquvchi kartasi (Umumiy, Natija, Davomat, Toʻlov, Oila: ota-ona ulash, telefon, guruh almashtirish, bloklash, oʻchirish), toʻlovlar (qarzdorlar, cheklar, va'da/belgilash, tushum), statistika (Toʻlov, Oʻqish, Davomat), testlar, sozlamalar (tarif, karta, yordamchilar, shogird oyligi, shablon), Yana, e'lon, AI.
Yordamchi: menyu ruxsatga qarab qisqaradi (ruxsatsiz boʻlimlar yoʻq), Bugun/Statistika/AI ochiladi.
Oʻquvchi: Bugun, Mashq (Testlar/Mavzular), Natijalar (Testlar/Davomat), AI, Profil (ota-onani ulash, ism oʻzgartirish), toʻlov, xatolar.
Ota-ona: Farzandim (Umumiy/Testlar/Davomat, toʻlov, oylar), Ustoz, Profil (farzand ulash, bot xabarlari).
Bot: faqat 3 fayl, matn va tugma nomlari; funksiya yoʻqolishi yoʻq.

## Cheklov

Test maʼlumotlari kam edi (test, toʻlov, kurs natijalari yoʻq), shuning uchun natijali ekranlar (test natijasi, haftalik taqqoslash, toʻlov tarixi) asosan kod bilan solishtirildi, jonli koʻrilmadi. Ularni haqiqiy maʼlumotli stagingʼda Sanjar bir koʻrib chiqsa yaxshi.

## Sanjar qarorini kutayotganlar

- #4 Ota-onaga haftalik taqqoslash va «oshdi/tushdi» ni qaytaraymi (kichik blok «Umumiy» tabida)?
- #1 Oʻquvchi sahifasi tablariga qizil nuqtani qaytaraymi (umumiy `Segment` ga belgi qoʻshiladi)?
- #2 Telefondagi oʻquvchi qatoriga telefon/ota-ona/bot teglarini qaytaraymi yoki hozirgi toza koʻrinish qolsinmi?
- #5 «Eng uzun seriya» va 30 kunlik faollik kartasi kerakmi?
