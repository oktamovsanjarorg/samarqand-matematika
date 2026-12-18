# 13: Tez test (utest tajribasidan reja)

> Holat (2026-12-09): T-332…T-339 bajarildi — admin "Testlar" bo'limi va Mini App "Testlar". T-341 ham bajarildi (2026-12-13), T-342 va T-343 (2026-12-17). Qolgani: T-340 (Rasch, Excel). Vazifalar `09-tasks.md` 8-bosqichda.
> Manba: `~/projects/utest` (Utestappbot): `docs/01-DOMEN-VA-BAHOLASH.md`, `docs/04-UX-OQIMLAR.md` §2–3, §6.

## 1. Nima uchun

Hozir ustozda test yaratishning to'rt yo'li bor, hammasi og'ir yoki tor:

| Hozirgi tur | Qanday yaratiladi                                        | Kamchiligi                       |
| ----------- | -------------------------------------------------------- | -------------------------------- |
| Mavzu testi | Savollar bankidan, har savol muharrirda (KaTeX)          | Har savolni yozish uzoq          |
| Haftalik    | Banktagi savollar + yechim rasmi, AI va ustoz tekshiradi | Haftasiga bitta, oynasi qat'iy   |
| Mock        | Imtihon shabloni bo'yicha savollar                       | Savollar yana qo'lda kiritiladi  |
| Offline     | Qog'ozda yoziladi, natija Excel/OMR'dan import           | O'quvchi onlayn topshira olmaydi |

utest'ning asosiy g'oyasi: **savol matni kiritilmaydi**. Ustozda test allaqachon PDF yoki rasm bo'lib turadi
(ko'pincha Telegramda). U faylni biriktiradi va faqat **javoblar kalitini** yozadi (`abcdabcd…`), 3 daqiqada.
O'quvchi faylni Mini App'da ochib, javob varaqasini to'ldiradi, tizim darhol baholaydi.

Matematikaga moslash: javob turlari orasida **son** va **ifoda** bor, ular uchun bizda tayyor tekshiruv bor
(`packages/math`: son ekvivalentligi BR-M04, ifoda tengligi T-074). Formula klaviaturasi (T-331) kalit
maydonida ham ishlaydi.

## 2. utest'dan olinadigan imkoniyatlar

| #   | Imkoniyat (utest)                                                                    | Bizda                                                                                | Vazifa |
| --- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------ |
| 1   | Kalitni istalgan ko'rinishda o'qish: `abcd`, `1-a, 2-b`, `1) A`, kirill `а б в г`    | Yangi sof parser, `packages/shared`, aniq xato matnlari                              | T-332  |
| 2   | Bo'limlar: savol oralig'i + javob turi + ball (aralash: 1–30 ABCD, 31–35 son)        | Bo'lim = diapazon, tur (`choice`/`numeric`/`expression`/`text`), ball                | T-333  |
| 3   | Baholash sof funksiya: `correct/wrong/blank/void/partial`, shkala                    | Sof funksiya; shkala: foiz, 5 ballik, faol imtihon shabloni (Rasch)                  | T-333  |
| 4   | "Yangi test" ekranida ikki maydon (nom, savollar soni), qolgani yopiq bo'limda       | Admin formasi, telefonda ham                                                         | T-335  |
| 5   | Shablon = ustozning saqlangan formasi (soni, bloklar, vaqt), bir bosishda to'ladi    | `AppSetting` da ustoz shablonlari                                                    | T-335  |
| 6   | Fayl: PDF yoki rasm, sahifalar rasmga aylantiriladi, suvli belgi (o'quvchi ismi)     | PDF admin brauzerida pdf.js bilan JPEG sahifalarga (Q-15 o'rniga), `MEDIA_DIR/tests` | T-336  |
| 7   | Kalit ekrani: matn, katak bilan belgilash, oldindan ko'rish jadvali, tegib tuzatish  | Admin, kalit kliyentga faqat ustozda ketadi                                          | T-336  |
| 8   | Qoidalar: ochiq / vaqt oynasi, davomiylik, urinishlar, natija va javoblar siyosati   | Standartlar: oyna yo'q, 1 urinish, natija darhol, javoblar yopilgach                 | T-337  |
| 9   | Ulashish: kod, deep link, guruhga kartochka                                          | Bizda o'quvchilar ma'lum: guruh(lar)ga e'lon, `web_app` tugma (T-093)                | T-337  |
| 10  | Topshirish: fayl tepada, javob varaqasi pastda, navigator, avtosaqlash, server vaqti | Mini App sahifasi, server vaqti (oltin qoida)                                        | T-338  |
| 11  | "Tez kiritish": qog'ozda yechganlar 90 javobni 1 daqiqada ko'chiradi                 | Katta `A B C D` tugmalar, avtomatik keyingi savol                                    | T-338  |
| 12  | Natija: ball, to'g'ri/xato/bo'sh, bo'limlar, o'rin, ulashish rasmi                   | Mavjud natija kartasi (T-194) qayta ishlatiladi                                      | T-339  |
| 13  | Ustoz test sahifasi: Natijalar · Statistika · Sozlamalar, Excel                      | Savol tahlili (% to'g'ri, eng ko'p tanlangan xato variant), Rasch                    | T-340  |
| 14  | Kalitni tuzatish va savolni bekor qilish (`void`) → qayta baholash, kalit versiyasi  | Audit (BR-C04), o'quvchiga "natija yangilandi"                                       | T-341  |
| 15  | Botga faylni yoki kalitni yuborish → "Qaysi testga biriktiray?"                      | Bot, faqat xodimga: kalit va rasmlar; PDF panelda (pdf.js brauzerda)                 | T-342  |
| 16  | (bizda qo'shimcha) Savollar bankidan tez test yig'ish: mavzu, qiyinlik, N ta         | Fayl o'rniga KaTeX savollar, kalit bankdan                                           | T-343  |

utest'dan **olinmaydigan**: ochiq test kodi bilan begonalar kirishi (bizda faqat o'z o'quvchilari, BR-A*),
taklif/do'st halqasi, ko'p ustozli platforma, ru tili.

## 3. Javob turlari va kalit formati

```jsonc
{ "t": "choice", "v": "a" }                       // bitta to'g'ri variant
{ "t": "choice", "any": ["a", "c"] }              // bahsli savol: ikkalasi qabul
{ "t": "numeric", "v": "3/4", "tol": "0,01" }     // packages/math son tengligi (3/4 = 0,75)
{ "t": "expression", "v": "2(x+1)" }              // T-074 ifoda tengligi
{ "t": "text", "any": ["bo'sh to'plam", "∅"] }    // apostrof va katta-kichik harf farq qilmaydi
{ "t": "void" }                                   // bekor qilingan: hammaga to'liq ball
```

Normalizatsiya (utest `01 §4`dan): `A`/`а`(kirill)/`1` → `a`; kirill pozitsiya bo'yicha (`в` → `c`!);
`-`, `_`, `.` bo'sh = belgilanmagan; son `12,5` = `12.5`, `1 000` = `1000`.

## 4. Ma'lumot modeli (taklif)

```
QuickTest      id, title, questionCount, sections Json [{title, from, to, type, options, points}],
               files Json [{key, pages}], opensAt?, closesAt?, durationMin?, maxAttempts (1),
               showResult (NOW|AFTER_CLOSE|NEVER), showAnswers (NOW|AFTER_CLOSE|NEVER),
               showRanking, groupIds String[], keyVersion, publishedAt?, createdById, deletedAt?
QuickKey       testId, q, expected Json            // @@id([testId, q]); kliyentga faqat xodimga
QuickAttempt   id, testId, userId, startedAt, deadlineAt?, submittedAt?, answers Json,
               score?, maxScore, correct, wrong, blank, keyVersion
```

## 5. Biznes qoidalar (taklif, vazifa bilan `04-business-rules.md` ga o'tadi)

- **BR-QT01** Kalit va to'g'ri javob topshirish paytida kliyentga yuborilmaydi; natija siyosati ruxsat bergandagina.
- **BR-QT02** Baholash sof funksiya: bir xil kirish → bir xil natija. Vaqt server bo'yicha, `deadlineAt` o'tsa javob qabul qilinmaydi.
- **BR-QT03** Kalit tahrirlansa `keyVersion` oshadi, hamma urinish qayta baholanadi, eski qiymat auditda qoladi.
- **BR-QT04** `void` savol hammaga to'liq ball beradi (bo'sh qoldirganga ham).
- **BR-QT05** Test faqat tanlangan guruh a'zolariga va to'liq kirishi borlarga ochiq (BR-A04 kabi).
- **BR-QT06** Kalit uzunligi savollar soniga teng bo'lmasa saqlanmaydi: qaysi raqamlar yetishmasligi aytiladi.

## 6. Bosqichlar

1. **Yadro** (T-332, T-333): parser va baholash, faqat sof funksiyalar va jadvalli testlar. Hech narsa ko'rinmaydi.
2. **Ustoz** (T-334…T-337): model, API, forma, fayl, kalit, qoidalar, guruhga e'lon.
3. **O'quvchi** (T-338, T-339): topshirish va natija.
4. **Tahlil va tuzatish** (T-340, T-341).
5. **Qulayliklar** (T-342, T-343).

### T-343: savollar bankidan tez test (bajarildi)

- Admin: "Yangi test" → "Savollar bankidan" (`/tests/new?from=bank`): nom, mavzular, qiyinlik (hammasi/oson/o'rta/qiyin), savollar soni (≤100).
- API `POST /admin/quick-tests/from-bank`: mos savollar tasodifan olinadi. Olinadi: SINGLE (≤6 variant, variant o'rni A–F harfiga),
  NUMERIC (chetlanish bilan), EXPRESSION (ustoz baholaydigani `manual` emas). MULTIPLE, MATCHING, WRITTEN olinmaydi.
  Mos savol yetmasa xato: "Bankda faqat N ta mos savol bor". Qoralama savollar ham olinadi (testning o'z nashri bor).
- Tartib: variantlilar (variant soni bo'yicha), son, ifoda; har tur o'z bo'limi, har to'g'ri javob 1 ball.
- Savol matni va variantlar testga nusxa bo'lib yoziladi (`QuickTest.bank`): bankdagi savol keyin tahrirlansa yoki o'chirilsa test buzilmaydi.
  Kalit odatdagi `answerKey`: tuzatish va bekor qilish (T-341) ishlaydi. Savollar soni va bo'limlar o'zgarmaydi.
- Fayl kerak emas: nashr kalit tayyor bo'lsa bo'ladi. O'quvchi "Savollar" oynasida KaTeX savollarni ko'radi va o'sha yerda javob beradi;
  "Javoblar" va "Tez kiritish" ham ishlaydi. Nusxada to'g'ri javob yo'q (BR-QT01).

Har bosqichdan keyin ustoz bilan sinov: birinchi haqiqiy test fayli va kaliti bilan (demo ma'lumot yaratilmaydi).
