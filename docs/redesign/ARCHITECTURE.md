# Arxitektura: hozirgi holat va maqsad

> 2026-12-17, `main` 9577ae5. Kod, hujjatlar (`docs/00–13`) va prod bazasidagi agregat sonlar asosida (shaxsiy ma'lumotsiz).

## 1. Tizim

```mermaid
flowchart LR
  subgraph TG[Telegram]
    S[O'quvchi]
    P[Ota-ona]
    T[Ustoz, yordamchi]
  end
  S & P --> MA[Mini App<br/>React, 7,8 ming qator]
  T --> AD[Panel<br/>React, 20 ming qator]
  S & P & T --> BOT[Bot, grammY]
  MA & AD -- "/api, JWT" --> API[API: NestJS, Fastify<br/>45 controller, 227 endpoint]
  BOT -- "internal/*, x-internal-key" --> API
  API --> DB[(PostgreSQL 16)]
  API --> FS[(MEDIA_DIR: cheklar, yechimlar)]
  API --> AI[AI provayder]
  API -- NotifyService --> TG
  API --- SCH[Rejalashtiruvchilar<br/>har daqiqada, bazada egallash]
  WEB[Sayt, statik] --> BOT
```

Umumiy paketlar: `shared` (Zod sxemalar), `math` (ifoda, Rasch), `ui-tokens` (faqat rang), `db` (Prisma).

**Yaxshi tomoni, tegilmaydi:** RBAC faqat serverda, bitta sxema API va UI uchun, e2e testlar (107 ta fayl), hajm chegaralari ESLint'da, oxirgi ma'lum holatni ko'rsatadigan kesh, audit.

## 2. Ma'lumotlar modeli (asosiysi)

```mermaid
erDiagram
  User ||--o| StudentProfile : ""
  Group ||--o{ StudentProfile : "a'zolari"
  StudentProfile ||--o{ ParentLink : ""
  User ||--o{ ParentLink : "ota-ona"
  User ||--o{ Attendance : ""
  Group ||--o{ Attendance : ""
  User ||--o{ Payment : ""
  Payment ||--o| Subscription : ochadi
  OfflineTest ||--o{ OfflineResult : "qog'ozda"
  QuickTest ||--o{ QuickAttempt : "fayl + kalit"
  WeeklyTest ||--o{ WeeklyAttempt : "bank + rasm"
  MockTest ||--o{ MockAttempt : "shablon, Rasch"
  Topic ||--o{ TopicAttempt : mashq
  User ||--o{ TutorChat : ""
  User ||--o{ DirectMessage : ""
```

To'liq kirish saqlanmaydi, hisoblanadi (BR-A04): qabul + ota-ona + obuna.

## 3. Prod'da nima ishlatilyapti

Bu jadval redesign'ning asosi: ekranlar shu tartibda muhim.

| Bo'lim                           | Prod'dagi holat (2026-12-17)                                   | Xulosa                             |
| -------------------------------- | -------------------------------------------------------------- | ---------------------------------- |
| Davomat                          | 13 kunda 980 belgi, 649 tasida uy vazifasi                     | **Yurak.** Eng qisqa yo'l          |
| Ota-ona                          | 165 ota-ona, 124 tasi oxirgi 7 kunda kirgan (o'quvchilar: 121) | **O'quvchi bilan teng auditoriya** |
| To'lov                           | 406 ta tasdiqlangan to'lov, **hammasi naqd**, chek 0           | Naqd birinchi, chek ikkinchi       |
| AI yordamchi                     | 64 o'quvchi, 619 savol                                         | O'quvchining asosiy ishi           |
| Offline (qog'oz) test            | 4 ta, hammasi e'lon qilingan, 176 natija                       | Haqiqiy natija manbai              |
| Yozishma                         | 18 kishidan 36 xabar, 16 javob (bir hafta)                     | Kerak, hali kichik                 |
| Tez, haftalik, mock, mavzu testi | **0 ta test, 0 ta savol, 0 ta urinish**                        | Mini App'ning bosh tabi bo'sh      |
| Darslar                          | 1 ta dars, nashr qilinmagan                                    | "Darslar" tabi bo'sh               |
| Kirish                           | 78 o'quvchi botga umuman kirmagan, 66 profil qabul qilinmagan  | Ro'yxatda ko'rinishi kerak         |

## 4. Muammolar

### Tuzilishga oid

1. **Ilova bo'sh narsadan boshlanadi.** O'quvchining bosh sahifasi "Testlar", ikkinchi tabi "Darslar". Ikkalasida ham prod'da hech narsa yo'q. Davomat Profil ichida, offline natija "Natijalar → Mock va offline imtihonlar" ostida, uchinchi bosishda.
2. **Besh xil test, besh xil dvigatel.** `weekly`, `mock`, `topic-tests`, `quick`, `offline`: API'da 5,4 ming qator, har birining o'z ro'yxati, ishlash ekrani, natija ko'rinishi va reytingi. Prod'da faqat `offline` ishlatiladi.
3. **Guruh ikki joyda.** Davomat `/attendance` da ham, `/groups/:id` da ham bor; a'zolar, oylik jadval, narx va sozlama guruh sahifasida bitta uzun ustunda.
4. **Odamlar uch joyda.** "Bot foydalanuvchilar", uning ichidagi "Ko'rib chiqish kerak" va alohida "Ota-onalar".
5. **To'lov uch joyda.** To'lovlar, Statistika → To'lovlar va o'quvchilar ro'yxatidagi to'lov tablari, bir-biriga yaqin, lekin bir xil bo'lmagan filtrlar bilan.

### Texnik qarz

| Qarz                                             | Dalil                                                                                                    | Yechim (PLAN)       |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ------------------- |
| Umumiy UI paketi yo'q, komponentlar ko'chirilgan | `MathText`, `ImageViewer`, `PageBoundary` deyarli, `Splash` aynan bir xil, ikki ilovada                  | R-01                |
| Bitta element har xil chizilgan                  | Tab tanlagichi 12 faylda, kamida 6 xil uslubda (ko'k, oq, ramkali); maydon uslubi 28 joyda `const field` | R-01                |
| Shrift o'lchamlari tasodifiy                     | `text-[10px]` dan `text-[17px]` gacha 62 ta qo'lda yozilgan o'lcham                                      | R-01                |
| **Shriftda `ʻ` (U+02BB) yo'q**                   | Manrope fayllarida bu belgi yo'q, brauzer uni qurilma shriftidan oladi: oʻ va gʻ har telefonda har xil   | R-01 (Commissioner) |
| `/me/school` uy vazifasi va izohni bermaydi      | `MySchool.attendance` faqat `date, status`; o'quvchi vazifasini faqat bot xabarida ko'radi               | R-02                |
| Bosh sahifada hech qachon to'lmaydigan kartalar  | "Yopilgan haftalik test hali yo'q", "30 kunda mavzu testi qayta ishlanmagan"                             | R-06                |

## 5. Maqsadli tuzilish

```mermaid
flowchart TB
  subgraph App[Mini App]
    direction LR
    A1[Bugun] --- A2[Mashq*] --- A3[Natijalar] --- A4[AI yordamchi] --- A5[Profil]
  end
  subgraph Par[Ota-ona]
    direction LR
    B1[Farzandim] --- B2[Ustoz] --- B3[Profil]
  end
  subgraph Pan[Panel]
    direction LR
    C1[Bugun] --- C2[Guruhlar] --- C3[O'quvchilar] --- C4[To'lovlar] --- C5[Yana]
  end
  App & Par & Pan --> UI[packages/ui: yagona komponentlar]
  UI --> TOK[ui-tokens]
```

\* "Mashq" tabi faqat nashr qilingan test yoki dars bo'lsa chiqadi. Bo'sh tab ko'rsatilmaydi.

Qarorlar:

- **Backend qayta yozilmaydi.** API, model va qoidalar barqaror. Faqat o'qish endpoint'lari to'ldiriladi (R-02), migratsiya kerak emas.
- **Test dvigatellari birlashtirilmaydi, ko'rinishi birlashtiriladi.** Ro'yxat, ishlash ekrani va natija bitta komponentda, har dvigatel unga adapter beradi. Hech kim ishlatmagan dvigatellarni hozir qayta yozish foydasiz xarajat; keyingi qadam Q-14 ga bog'liq.
- **Ishlatilmagan funksiya o'chirilmaydi.** Haftalik, mock va bank "Yangi test" ichidagi variantga aylanadi.
- **Eski manzillar ishlaydi.** Botda yuborilgan tugmalar (`/attendance`, `/weekly/:id`, `?child=&tab=`) yangi ekranga yo'naltiriladi.
