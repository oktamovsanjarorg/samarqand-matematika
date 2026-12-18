# 03: Arxitektura

## Umumiy ko'rinish

```
Telegram ──► bot (grammY) ──internal API──┐
   │                                      ▼
   └─ Mini App (React) ──HTTPS /api──► api (NestJS, Fastify) ──► PostgreSQL 16
                                          │     ▲
Admin panel (React) ──HTTPS /api──────────┘     │ rejalashtiruvchilar (setInterval, bazada egallash)
                                          │
                                          ├──► Telegram Bot API (xabarlar, NotifyService)
                                          ├──► AI provayder (Claude yoki DeepSeek, `AI_PROVIDER=off` bo'lsa yo'q)
                                          └──► MEDIA_DIR (yechim rasmlari, cheklar)
```

Production'da hammasi bitta serverda Docker Compose bilan ishlaydi (`06-infrastructure.md`). Caddy (`web` konteyneri) Mini App'ni `/`, admin panelni `/admin/` da beradi va `/api` ni API'ga uzatadi. Mini App sahifalari alohida chunk'larda yuklanadi (T-131): birinchi ochilishda faqat Asosiy (~112 KB gzip), KaTeX matematik matnli sahifa ochilganda. Deploydan keyin eski sahifa yo'q chunk'ni so'rasa (`vite:preloadError`), sahifa bir marta qayta yuklanadi. Admin panelda ham shunday (T-132): kirish va bosh sahifa darhol, qolgani kerak bo'lganda (~110 KB gzip).

## Monorepo

| Paket                | Vazifasi                                                                                                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api`           | NestJS 11 (Fastify, swc). REST, RBAC, rejalashtiruvchilar, AI navbati, bot xabarlari                                                                                                   |
| `apps/bot`           | grammY: `/start`, `/admin` (kirish havolasi), `/ota` (ota-ona havolasi), telefon kontakti, oddiy matn ustozga (BR-X01). API'ga `internal/*` orqali murojaat qiladi                     |
| `apps/miniapp`       | O'quvchi va ota-ona uchun Telegram Mini App (React 18, Vite, React Query, Tailwind)                                                                                                    |
| `apps/admin`         | Ustoz va yordamchi paneli (React 18, Vite, React Query)                                                                                                                                |
| `apps/landing`       | Sayt (T-173): build paytida statik HTML, sitemap va robots; asosiy domenda Caddy beradi                                                                                                |
| `packages/db`        | Prisma sxemasi va migratsiyalar                                                                                                                                                        |
| `packages/shared`    | Zod sxemalar va tiplar (API va UI bitta sxemadan), rollar, baholash, CSV                                                                                                               |
| `packages/math`      | Son va ifoda ekvivalentligi, ifoda parseri va LaTeX ko'rinishi, Rasch (ADR-0003, ADR-0005)                                                                                             |
| `packages/ui-tokens` | Ranglar (CSS o'zgaruvchilari, yorug'), Telegram oynasi ranglari, Tailwind preset. Hex rang faqat shu yerda                                                                             |
| `packages/ui`        | R-01: admin va Mini App uchun umumiy React komponentlari (`Page`, `Block`, `Row`, `Button`, `Field`, `Chips`, `BottomNav`, holatlar). Build'siz, TS manbasidan; router'ga bog'lanmaydi |

Chegaralar (ESLint): UI va bot `@samarqand/db` ni import qilmaydi; paketlar ilovalarni import qilmaydi.

## API ichki tuzilishi

`apps/api/src/<modul>/`: `*.controller.ts` yupqa (ruxsat va kirish ma'lumoti), mantiq `*.service.ts` da.

| Modul                          | Nima qiladi                                                                                     |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `auth`                         | `initData` tekshiruvi, JWT, global `AuthGuard` (rol bazadan)                                    |
| `access`                       | BR-A04: to'liq kirish qarori (global)                                                           |
| `staff`                        | Admin kirish havolasi, yordamchilar (T-086)                                                     |
| `students`, `parents`, `users` | Profil, qabul, ota-ona ulanishi                                                                 |
| `content`, `questions`         | Kurs, mavzu, dars, savollar banki, javob tekshiruvi (`check.ts`)                                |
| `topic-tests`                  | Mavzu testlari, statistika, xatolar                                                             |
| `weekly`                       | Haftalik test, yechim rasmlari, reyting, ustoz navbati, AI tekshiruvi navbati, rejalashtiruvchi |
| `mock`                         | Imtihon shablonlari, mock, Rasch bilan baholash, rejalashtiruvchi                               |
| `tutor`                        | AI yordamchi suhbatlari, rejim qoidalari, kunlik limit                                          |
| `groups`, `offline`            | Guruhlar, davomat, CSV natijalar                                                                |
| `insights`, `dashboard`        | Faktli tavsiyalar, e'tibor ro'yxati, bosh sahifa                                                |
| `billing`                      | Tariflar, karta, cheklar, obuna                                                                 |
| `audit`                        | Audit yozuvi (global) va jurnal                                                                 |
| `notify`                       | Telegram xabarlari: matnlar `messages.ts` da, yuborish `NotifyService` (global)                 |
| `ai`                           | `AiProvider` interfeysi, Claude provayderi, promptlar (ADR-0004)                                |
| `storage`                      | `MediaStore`: rasmlar diskda (`MEDIA_DIR`)                                                      |

## Fon ishlari

Redis va BullMQ hozircha ishlatilmaydi (Redis konteyneri compose'da kelajak uchun turibdi). Fon ishlari API ichidagi rejalashtiruvchilarda:

| Rejalashtiruvchi        | Har (`WEEKLY_TICK_SEC`, 60 s) | Nima qiladi                                                                                              |
| ----------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------- |
| `WeeklyScheduler`       | daqiqada                      | ochilganda e'lon, 24 va 3 soatlik eslatma, yopish (0 ball, natija, ota-ona, ustozga hisobot), AI navbati |
| `ParentWeekReport`      | daqiqada                      | yakshanba 19:00 dan keyin ota-onalarga haftalik hisobot (BR-PA03), har ulanishga haftada bir marta       |
| `MockScheduler`         | daqiqada                      | ochilganda e'lon, yopish (vaqti o'tgan urinishlarni topshirish, Rasch yoki taxminiy ball, xabarlar)      |
| `SubscriptionReminders` | daqiqada                      | obuna tugashiga 3 kun qolganda va tugaganda eslatma (BR-B06)                                             |

Har ish bazada `updateMany ... where: { closedAt: null }` kabi shart bilan "egallanadi", shuning uchun ikki nusxa ishlasa ham xabar ikki marta ketmaydi. AI navbati (`AiReview`) yozuvlarni partiyalab oladi, 3 martagacha qayta uradi, 10 daqiqa osilib qolganini qaytadan oladi.

## Unumdorlik (T-189)

- **Panel CSP va birinchi skript (T-370):** Caddy panelga `script-src 'self'` beradi: `apps/admin/index.html` ga ichki `<script>` yozilmaydi (build xato beradi). Birinchi chizilishdan oldingi kod `apps/admin/boot.js` da. Xodimning Telegram chatidagi menyu tugmasi panelning o'zini ochadi (`staff-menu.service.ts`), Mini App orqali o'tilmaydi.
- **Birinchi ekran (T-365):** `packages/ui-tokens/splash.{html,css,js}` (Vite plagini) logotip chizilishini tokenlar bilan `index.html` ichiga yozadi, u hech qanday faylni kutmaydi. `telegram-web-app.js` `defer` bilan va o'z serverimizdan (T-393: `apps/{miniapp,admin}/public/assets/telegram-web-app-<xesh>.js`, ikkala `index.html` da `/assets/...` yo'li, admin'ga `/admin/` ni Vite o'zi qo'shadi; yangilash: telegram.org'dagi faylni yangi xesh nomi bilan saqlab, ikkala `index.html` da nomni almashtirish, chunki `/assets/` 1 yil keshlanadi), asosiy CSS havolasi logotipdan keyin turadi. `POST auth/telegram` skriptlarni kutmay ketadi (`lib/early-login.ts`). Birinchi faylga zod tushsa, build xato beradi: o'zgarmaslar `packages/shared` da `*-consts.ts` ga ajratiladi.
- **Prisma `_count` katta jadvalda ishlatilmaydi.** `_count: { select: { answers: ... } }` (where bilan ham, where'siz ham) bog'langan **butun** jadvalni `GROUP BY` qiladi: bitta o'quvchining 40 ta urinishi uchun ham platformadagi barcha javoblar sanaladi. Javoblar, urinishlar, natijalar, xabarlar, rasmlar uchun `groupBy({ by: [...], where: { id: { in: ids } } })` va `common/count-map.ts` ishlatiladi. Kichik jadvallar (savollar, ota-onalar, guruh a'zolari) va barcha qatorlar kerak bo'lgan ro'yxatlar bundan mustasno.
- **Ko'p qatorli statistika bazada sanaladi** (`common/answer-stats.ts`, `$queryRaw` + `GROUP BY`): har javobni JS'ga yuklab sanash taqiqlanadi.
- **Postgres JIT o'chiq** (migratsiya `disable_jit`): qisqa so'rovlarda xarajat noto'g'ri baholansa kompilyatsiyaga 300 ms gacha ketardi.
- **Front-end:** sahifalar `lazy`, KaTeX va zod alohida fayllarda, kutubxonalar `vendor` faylida (deploy'da brauzer keshida qoladi). `/assets/*` bir yilga keshlanadi.
- **Oxirgi ma'lum holat (T-191):** Mini App `lib/query-cache.ts` orqali ro'yxatdagi so'rovlarni (profil, statistika, haftalik, reyting ...) `localStorage` da saqlaydi va qayta ochilganda kirishni kutmasdan chizadi, yangisi fonda keladi. Kesh Telegram ID bo'yicha alohida, versiyasi ma'lumot shakliga bog'langan: `packages/shared/src` va `apps/miniapp/src/lib` hash'i (t1218; shakl o'zgargan deploy'dan keyin eski ma'lumot o'qilmaydi, boshqa deploy'lar keshni o'chirmaydi), 7 kundan eski bo'lsa tashlanadi. Test savollari, urinishlar, to'lov va AI suhbatlari keshlanmaydi. Kesh faqat ko'rsatish uchun: qarorlar serverda. Yangi so'rov kalitini ro'yxatga qo'shishdan oldin javobida maxfiy narsa yo'qligini tekshiring. Kirgan foydalanuvchi (rol, token emas) versiyadan qat'i nazar saqlanadi: ota-ona keshdan ochilganda kirishni kutmay o'z sahifasini ko'radi (t1218). Pastki tab chunk'lari birinchi ekran so'rovlari tugagach oldindan yuklanadi (sekin internetda ular bilan raqobatlashmasin), admin "Bugun" o'ng ustun so'rovlari dashboard bilan bir vaqtda ketadi. Kirish (JWT) hali kelmagan bo'lsa Mini App so'rovlari `Authorization: tma <initData>` bilan darhol ketadi: AuthGuard imzoni tekshiradi, faqat bazada bor va xodim bo'lmagan hisobni qabul qiladi, aks holda 401 va ilova kirib takrorlaydi. Asosiy shrift `index.html` da preload qilinadi.
- Tekshirish: lokal alohida bazada real hajm (400 o'quvchi, 160 ming javob) bilan endpoint vaqti va so'rovlar soni o'lchanadi.

## Nosozliklarni ko'rish (T-190)

- Klient xatosi (render, hodisa, ushlanmagan promise) `report-error.ts` orqali `POST client-errors` ga ketadi: ochiq endpoint, faqat yo'l (query va hash'siz), bir yuklanishda ko'pi bilan 3 ta, tarmoq uzilishi, eskirgan chunk va `ApiError` yuborilmaydi.
- `AlertService` (global): dasturchiga (`ALERT_TELEGRAM_IDS`) Telegram xabari, `AlertGate` bilan shovqinsiz. `SafeErrorsFilter` 500 xatoni `describeError` ko'rinishida (xabar matnisiz) yuboradi.
- `main.ts`: `unhandledRejection` jarayonni to'xtatmaydi (logga va dasturchiga), `uncaughtException` da jarayon chiqadi va Docker qayta ko'taradi.

## Kirish oqimlari

- **Mini App:** Telegram `initData` → `POST auth/telegram` → JWT (`JWT_TTL`) va o'quvchi/ota-ona profili (T-189: ilova ochilishida `/me/profile` kutilmaydi). Har so'rovda `AuthGuard` foydalanuvchini va rolini bazadan oladi; bloklangan bo'lsa token ishlamaydi.
- **Admin:** botga `/admin` → bot `internal/admin-login-link` → 5 daqiqalik bir martalik havola → `auth/admin-link` → admin JWT (`ADMIN_JWT_TTL`, 12 soat).
- **Bot → API:** `internal/*` endpoint'lari `InternalGuard` bilan: `x-internal-key` sarlavhasi bot tokenidan hosil qilingan kalit bilan solishtiriladi.

## Xatolar va matnlar

- Kirish ma'lumoti Zod bilan tekshiriladi (`parseBody`), xato 400.
- Biznes xatolari `{ code, message }` ko'rinishida (`LOCKED`, `NAME_LOCKED`, `NOT_EMPTY`, `AI_BLOCKED` ...), matni o'zbekcha va foydalanuvchiga ko'rsatiladi.

## Sinov

- `packages/*`: vitest unit testlari (jadvalli).
- `apps/api/test`: haqiqiy Postgres bilan e2e (har endpoint'ga "ruxsat yo'q" testi, BR ID nomda).
- `e2e/`: Playwright (Pixel 7): Mini App Telegram stub bilan, admin bir martalik havola bilan, axe (WCAG AA), skrinshotlar `e2e/.results/`.
- CI: lint, format, typecheck, test, build, Prisma drift, Playwright; deploy shularga bog'liq.

## Arxitektura qarorlari

`docs/adr/`: 0001 noldan yozish va intizom, 0002 brend rangi, 0003 matematika kutubxonalari (o'z parserimiz), 0004 AI provayder, 0005 Rasch.
