# Bajarish rejasi

> Boshlanishi: Sanjar "bajartir" desa. Har bo'lak alohida PR, o'z testi va skrinshoti bilan. Hajm: S, M, L (nisbiy).
> PR chegarasi 400 qator (CLAUDE.md). L bo'laklar ichida a, b, c ga bo'lingan.

## Ketma-ketlik

```mermaid
flowchart LR
  R01[R-01 Dizayn tizimi] --> R03[R-03 Ilova: karkas, Bugun]
  R01 --> R05[R-05 Ota-ona]
  R01 --> R06[R-06 Panel: karkas, Bugun]
  R02[R-02 API: o'qish] --> R03
  R02 --> R05
  R03 --> R04[R-04 Natijalar, Davomat, AI, Profil, To'lov]
  R03 --> R09[R-09 Test ishlash va natija]
  R06 --> R07[R-07 Guruh va davomat]
  R06 --> R08[R-08 Odamlar va to'lovlar]
  R06 --> R10[R-10 Testlar bo'limi]
  R06 --> R11[R-11 Qolgan panel]
  R01 --> R12[R-12 Bot va sayt]
  R04 & R05 & R07 & R08 & R09 & R10 & R11 & R12 --> R13[R-13 Yakuniy tekshiruv]
```

## Bo'laklar

| ID   | Nima                                                                                                                                                                   | Maket                      | Hajm | Kutadi            |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ---- | ----------------- |
| R-01 | **Dizayn tizimi.** a) Commissioner, o'lchamlar, `--c-tile`; b) `packages/ui`: asosiy komponentlar; c) `Panjara`, `Sheet`, `Segment`, `/_kit` sahifasi                  | `ds.css`, `ilova-15`       | L    | —                 |
| R-02 | **API: faqat o'qish.** `/me/school` ga uy vazifasi, izoh va keyingi dars vaqti; ota-onaga oxirgi dars; `hasPractice` belgisi; ilovadan ota-ona havolasi. Migratsiyasiz | —                          | M    | —                 |
| R-03 | **Ilova karkasi va Bugun.** Yangi tablar, "Mashq" shartli, kirish ekranlari                                                                                            | `ilova-01`, `ilova-02`     | M    | R-01, R-02        |
| R-04 | **Ilova: qolgan tablar.** a) Natijalar va Davomat; b) AI, Ustozga yozish; c) Toʻlov, Profil                                                                            | `ilova-08..12`             | L    | R-03              |
| R-05 | **Ota-ona.** a) Farzandim; b) Profil, to'lov, kutish holati                                                                                                            | `ilova-13`, `ilova-14`     | M    | R-01, R-02        |
| R-06 | **Panel karkasi va Bugun.** Pastki 5 tab, "Yana", yon menyu, eski manzillardan yo'naltirish                                                                            | `panel-01`, `panel-02`     | M    | R-01              |
| R-07 | **Guruh va davomat.** a) guruh sahifasi 4 bo'lim; b) davomat qatori va saqlash yakuni; c) oylik panjara; d) kun tanlagich                                              | `panel-03..06`             | L    | R-06              |
| R-08 | **Odamlar va to'lovlar.** a) ro'yxat va ko'rib chiqish; b) karta; c) qarzdorlar va naqd oynasi; d) cheklar                                                             | `panel-07..11`             | L    | R-06              |
| R-09 | **Test ishlash va natija (ilova).** a) bitta ishlash ekrani; b) bitta natija; c) Mashq va dars                                                                         | `ilova-03..07`             | L    | R-03              |
| R-10 | **Testlar bo'limi (panel).** a) bitta ro'yxat; b) qog'oz test 3 qadamda; c) kalit va fayl; d) tahlil; e) bank, tekshirish                                              | `panel-13..18`             | L    | R-06, PR #369–371 |
| R-11 | **Qolgan panel.** a) Xabarlar; b) Statistika; c) Eʼlon, AI; d) Sozlamalar, axlat qutisi, kontent                                                                       | `panel-12`, `panel-19..24` | L    | R-06              |
| R-12 | **Bot matnlari va sayt**                                                                                                                                               | `bot-01`, `sayt-01`        | M    | R-01              |
| R-13 | **Yakun.** Eski komponentlarni o'chirish, `11-ux.md` va BR'larni yangilash, `pnpm ui:audit`, birinchi yuklanish hajmini solishtirish                                   | —                          | S    | hammasi           |

## Parallel ketishi

Ko'pi bilan 3 ishchi:

1. **1-to'lqin:** R-01 va R-02 (bir-biriga tegmaydi).
2. **2-to'lqin:** R-03, R-05, R-06. Fayllari alohida: ilova o'quvchi, ilova ota-ona, panel.
3. **3-to'lqin:** R-07, R-08, R-04. Birinchi navbatda shular, chunki prod'da har kuni ishlatiladi.
4. **4-to'lqin:** R-09, R-10, R-12.
5. **5-to'lqin:** R-11, keyin R-13.

R-07 va R-08 ikkalasi `MemberPay` va naqd formaga tegadi: naqd oynasi R-08 da yoziladi, R-07 eski formani vaqtincha qoldiradi.

## Chiqarish

- `main` ga merge darhol prod'ga chiqadi. Shuning uchun bo'laklar **`redesign` integratsiya branch'iga** yig'iladi, har to'lqin staging'da ko'riladi. Prod'ga har ilova yaxlit chiqadi: avval panel (3 kishi ishlatadi, fikri tez keladi), keyin ota-ona va o'quvchi ilovasi. Yarim eski, yarim yangi ekran hech kimga ko'rinmaydi.
- Shu davrda `main` dagi tuzatishlar har to'lqin boshida `redesign` ga olinadi.
- Qaytarish: oldingi SHA'ga deploy. Migratsiya yo'qligi uchun xavfsiz.

## Xavflar

| Xavf                                                                             | Chora                                                                                                     |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Ustoz o'rgangan menyu o'zgaradi ("Davomat" tabi "Guruhlar" ichiga o'tadi)        | Bugun sahifasida hozirgi dars bitta bosishda; R-06 va R-07 ni ustoz staging'da ko'rib tasdiqlaydi         |
| "Bot foydalanuvchilar" nomi ustozning so'rovi edi (T-387), maketda "Oʻquvchilar" | Ustozdan so'raladi. Javob kelmasa T-387 dagi nom qoladi                                                   |
| 107 ta e2e fayl eski matn va tuzilishga bog'langan                               | Har bo'lak o'z testlarini shu PR'da yangilaydi; `data-testid` lar saqlanadi                               |
| Botdagi eski tugmalar                                                            | R-06 va R-03 da yo'naltirish va testi                                                                     |
| Birinchi yuklanish sekinlashadi                                                  | Shrift +12 KB; `packages/ui` faqat ishlatilgan qismi bilan; R-13 da o'lchov, hozirgi ~112 KB dan oshmasin |
| Davomat saqlash mantig'i buziladi (qoralama, to'qnashuv, jim saqlash)            | R-07 faqat ko'rinish; `attendance-draft` va API o'zgarmaydi, 8 ta davomat e2e testi o'tishi shart         |
| O'quvchi ilovasida uy vazifasi va izoh ko'rinishi BR-G02 matnini o'zgartiradi    | Bu ma'lumot botda allaqachon boradi; hujjat R-02 da yangilanadi                                           |
| Ochiq PR'lar #369–371 (testlar) bilan to'qnashuv                                 | R-10 ular merge bo'lgach boshlanadi                                                                       |

## Sanjar tasdiqlashi kerak bo'lgan qarorlar

Javob bo'lmasa, birinchi variant qo'llanadi.

1. **"Mashq" tabi** test yoki dars paydo bo'lguncha yashirin tursin (yoki doim ko'rinsin).
2. **Panelda "Davomat" alohida tab bo'lmasin**, "Guruhlar" va "Bugun" ichida bo'lsin (yoki qolsin).
3. **Shrift Commissioner** bo'lsin (yoki Manrope qolsin, unda `ʻ` muammosi qoladi).
4. **Prod'ga yaxlit chiqsin** (yoki bo'lak-bo'lak).
