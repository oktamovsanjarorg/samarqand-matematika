# 01: Funksional talablar (FR)

> Har talabga ID beriladi. Batafsil qoidalar `04-business-rules.md` da (BR), vazifalar `09-tasks.md` da (T).
> ✅ bajarilgan · 🟨 qisman · ⬜ hali yo'q

## Kirish va profil (FR-A)

| ID     | Talab                                                                                                         | BR               | T            | Holat |
| ------ | ------------------------------------------------------------------------------------------------------------- | ---------------- | ------------ | ----- |
| FR-A01 | Mini App'ga Telegram orqali parolsiz kirish; ustoz va yordamchi admin panelga botdagi `/admin` havolasi bilan | BR-A01..A03      | T-010        | ✅    |
| FR-A02 | O'quvchi onboarding: ism-familiya va telefon (bot tugmasi orqali)                                             | BR-S01, S02, S04 | T-020        | ✅    |
| FR-A03 | Ustoz o'quvchini qabul qiladi, kirish rejimini (AUTO, FREE, CLOSED) tanlaydi; o'quvchiga xabar boradi         | BR-S03, BR-A04   | T-020, T-081 | ✅    |
| FR-A04 | Ota-ona `/ota` havolasi va o'z raqami bilan ulanadi, ustoz tasdiqlaydi, shubha belgilari ko'rinadi            | BR-S05, S06      | T-020, T-073 | ✅    |
| FR-A05 | Ustoz yordamchi tayinlaydi (taklif havolasi bilan ham) va olib tashlaydi                                      | BR-A05           | T-086, T-155 | ✅    |
| FR-A06 | Ustoz va yordamchi Mini App'ni ochsa to'g'ridan-to'g'ri admin panel                                           | BR-A06           | T-158, T-168 | ✅    |

## Kontent va savollar (FR-C)

| ID     | Talab                                                                                                                   | BR             | T            | Holat |
| ------ | ----------------------------------------------------------------------------------------------------------------------- | -------------- | ------------ | ----- |
| FR-C01 | Kurs → mavzu → dars: yaratish, tartiblash, nashr, o'chirish; konspekt Markdown va LaTeX bilan, jonli ko'rinish          | BR-C01..C04    | T-021        | ✅    |
| FR-C02 | Bepul va pullik dars; pullik dars to'liq kirish bilan ochiladi                                                          | BR-C02, BR-A04 | T-021        | ✅    |
| FR-C07 | Yangi dars haqida o'quvchilarga bot xabari (ustoz tugmasi bilan)                                                        | BR-C05         | T-091        | ✅    |
| FR-C03 | Savollar banki: 6 tur, namunaviy yechim, qiyinlik, ko'nikma teglari; matn va teg bo'yicha qidiruv                       | BR-Q01..Q03    | T-022, T-096 | ✅    |
| FR-C04 | Javobni avtomatik tekshirish: son (kasr, vergul), ifoda (ekvivalentlik), moslashtirish; qolganini ustoz tekshiradi      | BR-M04, BR-Q03 | T-014, T-074 | ✅    |
| FR-C05 | Excel (.xlsx yoki CSV) dan savol import (T-100, T-154); Word'dan import (T-026: pandoc, Word formulalari LaTeX bo'ladi) | BR-Q04         | T-100, T-026 | ✅    |
| FR-C06 | Darsda himoyalangan video (HLS, belgi)                                                                                  |                |              | ⬜    |

## Testlar (FR-T)

| ID     | Talab                                                                                                                   | BR               | T                   | Holat |
| ------ | ----------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------- | ----- |
| FR-T01 | Mavzu testi: mashq, qayta ishlash, topshirgach to'g'ri javob va yechim                                                  | BR-P01..P05      | T-023               | ✅    |
| FR-T02 | Haftalik test: 1 haftalik oyna, bitta urinish, har savolga yechim rasmi, topshirmaganga 0                               | BR-W01..W04, W09 | T-030, T-031        | ✅    |
| FR-T03 | Haftalik test ochilganda xabar, yopilishiga 24 va 3 soat qolganda eslatma                                               | BR-W07           | T-030, T-080        | ✅    |
| FR-T04 | AI yechimni tekshiradi (hukm, qadamlar, ko'chirish signallari); shubha faqat ustozga                                    | BR-W05, W06      | T-032, T-033        | ✅    |
| FR-T05 | Ustoz navbati: shubhali va qo'lda tekshiriladigan javoblar birinchi, ball va izoh; yopilganda ustozga hisobot           | BR-W05, W06      | T-034, T-084        | ✅    |
| FR-T06 | Reyting: test bo'yicha va umumiy; natija oyna yopilgandan keyin                                                         | BR-W08, W10      | T-035               | ✅    |
| FR-T07 | Mock (Milliy sertifikat): shablon, bo'limlar, server vaqti, avtomatik topshirish, Rasch yoki taxminiy ball, daraja      | BR-M01..M07      | T-050..T-053        | ✅    |
| FR-T08 | Offline test natijalarini CSV'dan import qilish va o'quvchiga moslash                                                   | BR-G04           | T-056               | ✅    |
| FR-T09 | Natijalarni Excel'ga (.xlsx, T-154) yuklab olish: haftalik, mock, o'quvchilar ro'yxati                                  |                  | T-076, T-078        | ✅    |
| FR-T10 | "Xatolarim": oxirgi javobi xato savollar to'g'ri javob va yechim bilan; Asosiy'da turtki; faqat xatolarni qayta ishlash |                  | T-079, T-083, T-104 | ✅    |

## AI yordamchi (FR-Y)

| ID     | Talab                                                                                       | BR          | T            | Holat |
| ------ | ------------------------------------------------------------------------------------------- | ----------- | ------------ | ----- |
| FR-Y01 | Mashqda Sokratik yordamchi: avval ishora, to'liq yechim urinishdan keyin                    | BR-T02      | T-040, T-041 | ✅    |
| FR-Y02 | Ochiq haftalik test va mock savollari bo'yicha yordam yo'q; mock paytida butunlay o'chiq    | BR-T01, M06 | T-040        | ✅    |
| FR-Y03 | Test yopilgach "Xatoni tushuntir": o'quvchining rasmi va ustoz izohi asosida                |             | T-043        | ✅    |
| FR-Y04 | Kunlik limit; barcha suhbatlar saqlanadi, ustoz ko'radi                                     | BR-T03, T04 | T-040, T-042 | ✅    |
| FR-Y05 | Admin AI agenti: oddiy soʻz bilan buyruq, amal faqat tasdiq bilan                           | BR-T05      | T-156        | ✅    |
| FR-Y06 | Adminda AI bitta bo'limda: agent va o'quvchilar suhbatlari, agent suhbatlarni tahlil qiladi | BR-T04, T05 | T-177        | ✅    |

## Guruhlar, davomat, ota-ona (FR-G)

| ID     | Talab                                                                                                                                                                                                                                                     | BR             | T                                        | Holat |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------- | ----- |
| FR-G01 | Offline guruhlar va a'zolar                                                                                                                                                                                                                               | BR-G01         | T-054                                    | ✅    |
| FR-G02 | Davomat (keldi, kelmadi, kechikdi; uy vazifasi va izoh); har belgi o'quvchiga va ota-onaga, tuzatish xabari; oylik jadval va Excel                                                                                                                        | BR-G02, G03    | T-055, T-108, T-219, T-223               |
| FR-G03 | Ota-ona kabineti: farzandlar, davomat, natijalar (mavzu, haftalik, mock, offline), takrorlash kerak mavzular; haftalik, oylik va butun davr o'sishi                                                                                                       | BR-PA01, PA02  | T-069, T-073, T-114, T-350, T-352, T-355 | ✅    |
| FR-G04 | Ota-onaga hisobot: haftalik va mock natijasi; yakshanba kuni haftalik hisobot (davomat, uy vazifasi, testlar)                                                                                                                                             | BR-PA03        | T-035, T-082, T-355                      | ✅    |
| FR-G05 | Ustozdan eʼlon: qabul qilingan o'quvchilar va tasdiqlangan ota-onalarga (guruh bo'yicha), oldindan soni bilan; yuborilganlar tarixi; ota-onasi ulanmaganlarga eslatma (BR-A04); oldindan rejalashtirish (30 kungacha), kutayotganini bekor qilish (T-289) |                | T-116, T-117, T-137                      | ✅    |
| FR-G07 | Boy e'lon: rasm, qalin va kursiv, har kimga o'z ismi, tayyor matnlar, Telegram ko'rinishi, "Menga sinov", kimga yetgani, 48 soat ichida qaytarib olish                                                                                                    | BR-N01, BR-N02 | T-362, T-363                             | ✅    |
| FR-G06 | Ustoz va yordamchiga ertalabki xulosa (Toshkent 08:00 dan keyin, kuniga bir marta): kutayotgan ishlar soni, ish bo'lmasa xabar yo'q                                                                                                                       |                | T-139                                    | ✅    |

## To'lov (FR-B)

| ID     | Talab                                                                                                                 | BR             | T                   | Holat |
| ------ | --------------------------------------------------------------------------------------------------------------------- | -------------- | ------------------- | ----- |
| FR-B01 | Qo'lda to'lov: tarif, karta, chek rasmi, tasdiq yoki rad, obuna                                                       | BR-B01..B05    | T-025               | ✅    |
| FR-B03 | Obuna tugashi haqida eslatma: o'quvchi va ota-onaga (oldin, tugaganda, 3 kundan keyin)                                | BR-B06         | T-090, T-230        | ✅    |
| FR-B04 | Oylik tushum: tasdiqlangan to'lovlar, tariflar bo'yicha, Excel                                                        | BR-B05         | T-109               | ✅    |
| FR-B05 | Ota-ona farzandi uchun toʻlaydi: tarif, karta, chek, holat                                                            | BR-B07         | T-120, T-121        | ✅    |
| FR-B06 | Toʻlov statistikasi: tushum oylar boʻyicha, yangi va uzaytirgan toʻlovchilar, toʻlamaganlar                           | BR-B05         | T-211               | ✅    |
| FR-B07 | Naqd to'lov: xodim qayd etadi, obuna ochiladi, tushumda alohida                                                       | BR-B09         | T-210, T-214..T-216 | ✅    |
| FR-B08 | To'lovlar sahifasi: statistika, o'quvchilar obuna holati bilan, qidiruv, filtr va to'lov kiritish                     | BR-B05, BR-B09 | T-220, T-222        | ✅    |
| FR-B09 | Qarzdorlar bilan ishlash: qo'ng'iroq, va'da kuni va sabab, muddati o'tgan va'da belgisi, guruh bo'yicha bot eslatmasi | BR-B10         | T-361               | ✅    |
| FR-B10 | Kutilayotgan tushum: to'lamaganlar va obunasi shu oy tugaydiganlar hisobga olingan oy yakuni                          | BR-B11         | T-364               | ✅    |
| FR-B02 | Click va Payme orqali to'lov                                                                                          |                |                     | ⬜    |

## Ustoz uchun (FR-U)

| ID     | Talab                                                                                                                                         | BR          | T                                 | Holat |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------------- | ----- |
| FR-U01 | Bosh sahifa: kutayotgan ishlar, menyu belgilari va muvaffaqiyat o'lchovlari                                                                   |             | T-061, T-105                      | ✅    |
| FR-U02 | "E'tibor kerak" o'quvchilar faktli sabab bilan; o'quvchi kartasi (haftalik, mock natijalari va cheklar bilan)                                 | BR-R02      | T-063, T-068, T-111, T-112        | ✅    |
| FR-U03 | O'quvchiga faktli tavsiya: kuchsiz mavzular, dars va testga havola                                                                            | BR-R01      | T-062                             | ✅    |
| FR-U04 | Audit jurnali: kim, qachon, nimani o'zgartirdi (yozuv backend'da; admin sahifasi T-213 da olib tashlandi)                                     | BR-C04      | T-075, T-213                      | ✅    |
| FR-U05 | Axlat qutisi: o'chirilgan kurs, mavzu, dars, savol, offline test, ota-ona ulanishi va guruhni istalgan payt qaytarish                         | BR-C06, C07 | T-099, T-260, T-261, T-411, T-412 | ✅    |
| FR-U06 | O'quvchilar ro'yxatida "To'lamagan" filtri, tugayotganlar ro'yxati (To'lovlar sahifasida), obuna muddati va ota-ona telefoni (Excel'da ham)   | BR-A04      | T-110, T-123, T-127               | ✅    |
| FR-U07 | Ustoz bilan yozishma: o'quvchi va ota-ona yozadi, xodim panelda javob beradi, javob botda va ilovada; kutayotgan suhbatlar soni bosh sahifada | BR-X01..X03 | T-358..T-360                      | ✅    |
| FR-U08 | Ustoz hamma maʼlumotini (arxiv, tugatgan va oʻchirilganlar bilan) bitta Excel faylda yuklab oladi                                             | BR-E01      | T-408, T-409, T-410, T-417        | ✅    |
| FR-U09 | Ustoz ilovadagi hamma rasmni yuklab oladi, har rasm Exceldagi yozuvga bogʻlangan                                                              | BR-E02      | T-418                             | ✅    |

## Nofunksional (NFR)

| ID     | Talab                                                          | Qanday tekshiriladi                      |
| ------ | -------------------------------------------------------------- | ---------------------------------------- |
| NFR-01 | RBAC faqat backend'da; har endpoint'da `@Roles` yoki `@Public` | API e2e "ruxsat yo'q" testlari           |
| NFR-02 | Test paytida to'g'ri javob kliyentga chiqmaydi                 | API testlari (BR-Q01, BR-P03)            |
| NFR-03 | WCAG AA: Telegram kunduzgi va tungi mavzusida (T-392)          | `e2e/a11y*.spec.ts` (axe)                |
| NFR-04 | Mini App 360px, tugmalar ≥44px; admin telefonda ishlaydi       | Playwright (Pixel 7) skrinshotlari       |
| NFR-05 | Kunlik zaxira, 90 kun va 2 yil saqlash, o'chirib bo'lmaydi     | `scripts/backup.sh`, `06-infrastructure` |
| NFR-06 | Sirlar faqat `.env` da, env Zod bilan tekshiriladi             | `apps/api/src/config/env.ts`             |
| NFR-07 | `main` faqat yashil CI bilan, deploy avtomatik                 | GitHub Actions                           |
