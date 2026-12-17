# Oqimlar: hozir, muammo, yangi

> Ekran nomlari [mockups/](mockups/index.html) dagi fayllarga mos.

## 1. O'quvchi

### Ro'yxatdan o'tish

```mermaid
flowchart LR
  B["Bot /start"] --> R[Raqamni ulashish]
  R --> M{Ustoz ro'yxatida bormi?}
  M -- ha --> W["Bu sizmisiz?"] --> H[Bugun]
  M -- yo'q --> N[Ism] --> H
  H --> Q[Ustoz qabul qiladi] --> O[Ota-ona havolasi] --> P[To'lov] --> F[To'liq kirish]
```

| Hozir                                                             | Yangi (`ilova-01`, `ilova-02`)                                    |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- |
| Ota-ona havolasi uchun ilovadan chiqib, botga `/ota` yozish kerak | Ilovada bitta tugma: "Telegramʼda yuborish"                       |
| Uchta shart bitta kartada, asosiy tugma doim "Obunani toʻlash"    | Tepada faqat keyingi qadam va uning tugmasi, qolganlari ro'yxatda |
| Ismi ro'yxatda bor o'quvchi ham "1/2, 2/2" sanog'ini ko'radi      | Ro'yxatda bo'lsa ism so'ralmaydi va qadam sanog'i chiqmaydi       |

### Har kungi

```mermaid
flowchart LR
  H[Bugun] --> D[Oxirgi dars: davomat, vazifa, ustoz izohi]
  H --> T[Ochiq test] --> RUN[Ishlash] --> SUB[Topshirish] --> RES[Natija] --> X[Xatolar] --> AI
  H --> NR[Yangi natija] --> RES
  H --> AI[AI yordamchi]
```

| Muammo                                                      | Yangi                                                                                          |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Bosh sahifa faqat test haqida, testlar esa yo'q             | "Bugun": keyingi dars, oxirgi dars, yangi natija, AI. Test ochilsa, u birinchi o'ringa chiqadi |
| Uy vazifasi holati va ustoz izohi ilovada yo'q, faqat botda | "Bugun" va Natijalar → Davomat da                                                              |
| Offline natija uchinchi bosishda                            | "Bugun" da darhol, "Natijalar" da hamma test bitta ro'yxatda                                   |
| Profil: 0 kunlik seriya, 0/6 yutuq, 0/0 mavzu               | Yutuqlar faqat birinchisi olingandan keyin chiqadi                                             |

### Test ishlash

| Muammo                                                                    | Yangi (`ilova-05..07`)                                             |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Tez testda savol va javob alohida tablarda: har savolda ikki marta o'tish | Fayl tepada, javob varaqasi pastda, bitta ekranda                  |
| Topshirish tasdig'i ikki dvigatelda ikki xil                              | Bitta oyna: bo'sh savollar raqami va o'sha savolga qaytish tugmasi |
| Natija to'rt xil ko'rinishda, emoji bilan                                 | Bitta ko'rinish: ball, o'rin, har savol panjarasi, bo'limlar       |

## 2. Ota-ona

```mermaid
flowchart LR
  L[Farzand yuborgan havola] --> C["Ota-onasimisiz?"] --> R[Raqam] --> W[Ustoz tasdig'i] --> F[Farzandim]
  BOT[Bot xabari] --> F
  F --> D[Davomat] & T[Testlar] & P[To'lov]
  F --> U[Ustozga yozish]
```

Ota-ona uchta narsani bilmoqchi: bugun bordimi, qanday o'qiyapti, to'lov qachon.

| Muammo                                                                    | Yangi (`ilova-13`, `ilova-14`)                       |
| ------------------------------------------------------------------------- | ---------------------------------------------------- |
| Birinchi ko'ringan blok obuna, keyin uchta raqam, keyin tab, keyin grafik | Tepada bugungi (yoki oxirgi) dars javobi bitta gapda |
| "Mavzu testlari" va "Haftalik test" kartalari prod'da hammada bo'sh       | Oxirgi test, qaysi turda bo'lsa ham                  |
| Bo'limlar ichida yana "Haftalik, Oylik, Butun davr"                       | Umumiy bo'limda shu oy; boshqa oylar bitta havolada  |
| Tasdiq kutayotganda faqat matn                                            | Nima bo'layotgani va ustozga yozish tugmasi          |

## 3. Ustoz va yordamchi

### Dars kuni

```mermaid
flowchart LR
  B[Bugun: hozirgi dars] --> D[Davomat] --> S[Saqlash va xabar] --> E[Kelmaganlar, vazifa qilmaganlar]
  E --> Q[Qo'ng'iroq]
  E --> N[Naqd to'lov]
```

| Muammo                                                                                  | Yangi (`panel-01..06`)                                                     |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Bosh sahifada 5 ta tezkor tugma, ishlar, maslahat, e'tibor, 7–10 karta, taklif havolasi | Hozirgi dars, kutayotgan ishlar, bugungi darslar, e'tibor kerak bo'lganlar |
| Davomatda har kelgan o'quvchiga izoh maydoni ochiladi, 24 kishilik guruhda sahifa uzun  | Uch belgili tugma; vazifa bitta qatorda, izoh faqat bosilganda             |
| Saqlangandan keyin hech narsa taklif qilinmaydi                                         | Kim kelmadi, kimga qo'ng'iroq qilish kerak                                 |
| Guruh sahifasi bitta uzun ustun: sozlama birinchi turadi                                | To'rt bo'lim: Davomat, Oʻquvchilar, Natijalar, Sozlash                     |
| Jadval erkin matn, noto'g'ri yozilsa eslatma ishlamaydi                                 | Kunlar bosib tanlanadi, matn shu tanlovdan yasaladi                        |

### Odamlar

| Muammo                                                                                       | Yangi (`panel-07..09`)                                 |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Har qatorda 3–4 ta belgi va "Oʻchirish" tugmasi: muhim narsa ko'rinmaydi, xavfli tugma yaqin | Belgi faqat muammo bo'lsa; o'chirish kartaning ichida  |
| Yangi o'quvchi va ota-ona so'rovi ikki sahifada                                              | Bitta "Koʻrib chiqish" navbati                         |
| Ro'yxatgacha telefonda 6 qator filtr va tugma                                                | Qidiruv va bitta almashtirgich; qolgani filtr oynasida |

### Pul

| Muammo                                                  | Yangi (`panel-10`, `panel-11`)                                    |
| ------------------------------------------------------- | ----------------------------------------------------------------- |
| Ro'yxatgacha 3 karta, prognoz jadvali va ikki qavat tab | Bitta tushum bloki, keyin darhol qarzdorlar                       |
| Naqd forma ro'yxat ichida ochiladi                      | Pastdan oyna: summa va muddat tayyor, tugmada aniq summa yozilgan |

### Test va natija

```mermaid
flowchart LR
  N[Yangi test] --> Q{Qayerda ishlanadi?}
  Q -- Qog'ozda --> F[Fayl] --> K[Ismlarni tekshirish] --> E["E'lon qilish"]
  Q -- "Ilovada, faylim bor" --> KL[Kalit] --> FL[Fayl] --> PB[Nashr]
  Q -- "Ilovada, bankdan" --> SV[Savol tanlash] --> TR["Haftalik, sinov, oddiy"] --> PB
  E & PB --> R[Natija va tahlil]
```

| Muammo                                                                           | Yangi (`panel-13..18`)                                  |
| -------------------------------------------------------------------------------- | ------------------------------------------------------- |
| "Testlar" va "Offline testlar" ikki bo'lim, haftalik va mock menyuda umuman yo'q | Bitta ro'yxat, bitta "Yangi test"                       |
| Offline yuklash formasi ro'yxat tepasida doim ochiq                              | Uch qadam, oxirida o'quvchiga boradigan xabar ko'rinadi |
| Tahlil bitta uzun sahifada 8 ta blok                                             | Umumiy, Oʻquvchilar, Savollar                           |

## 4. Bot

Davomat, natija va to'lov haqida birinchi xabar botda keladi, ilova undan keyin ochiladi. `bot-01`: birinchi qator javobning o'zi ("Dilshod darsga keldi"), ostida bitta tugma, u aynan shu ma'lumotning sahifasini ochadi.
