# 02: Rollar va ruxsatlar

> Manba: controller'lardagi `@Roles()` va `@Public()`. Global `AuthGuard` har so'rovda rolni bazadan oladi (BR-A03).
> Yangi endpoint qo'shilsa, shu jadval va "ruxsat yo'q" testi bir PR'da yangilanadi.

## Rollar

| Rol         | Kim                 | Qanday beriladi                                                    |
| ----------- | ------------------- | ------------------------------------------------------------------ |
| `TEACHER`   | Ustoz (ega)         | `.env`: `OWNER_TELEGRAM_IDS`, `OWNER_USERNAMES` (BR-A02)           |
| `ASSISTANT` | Yordamchi (shogird) | Ustoz Sozlamalar → Yordamchilar (BR-A05, T-086)                    |
| `STUDENT`   | O'quvchi            | Botga yoki Mini App'ga birinchi kirganda                           |
| `PARENT`    | Ota-ona             | Farzandining `/ota` havolasi orqali, ustoz tasdig'i bilan (BR-S05) |

O'quvchining pullik kontentga kirishi rol bilan emas, BR-A04 shartlari bilan belgilanadi (`AccessService`). Ustoz va yordamchida kirish doim bor.

## Ruxsatlar matritsasi

✅ ruxsat · — yo'q (403)

| Endpoint guruhi                                                                                                      | TEACHER | ASSISTANT | STUDENT | PARENT |
| -------------------------------------------------------------------------------------------------------------------- | :-----: | :-------: | :-----: | :----: |
| `admin/courses`, `topics`, `lessons`, `reorder` (kontent)                                                            |   ✅    |    ✅     |    —    |   —    |
| `admin/topics/:id/questions`, `admin/questions` (savollar)                                                           |   ✅    |    ✅     |    —    |   —    |
| `admin/trash` (axlat qutisi, tiklash)                                                                                |   ✅    |    ✅     |    —    |   —    |
| `admin/students` (ro'yxat, karta, qabul, kirish rejimi)                                                              |   ✅    |    ✅     |    —    |   —    |
| `admin/parent-links` (ota-ona so'rovlari)                                                                            |   ✅    |    ✅     |    —    |   —    |
| `admin/payments` (cheklar, tasdiq, rad, qarzdorlar BR-B10), `admin/students/:id/cash-payments` (naqd, BR-B09)        |   ✅    |    ✅     |    —    |   —    |
| `admin/plans` o'zgartirish, `admin/billing-card`, `admin/billing-options` (tarif, karta, onlayn to'lov kaliti, izoh) |   ✅    |     —     |    —    |   —    |
| `admin/exam-templates` o'qish                                                                                        |   ✅    |    ✅     |    —    |   —    |
| `admin/exam-templates` yaratish va tahrirlash                                                                        |   ✅    |     —     |    —    |   —    |
| `admin/weekly` (test, natija, tekshiruv navbati, ball)                                                               |   ✅    |    ✅     |    —    |   —    |
| `admin/mocks` (mock, natijalar)                                                                                      |   ✅    |    ✅     |    —    |   —    |
| `admin/quick-tests` (tez test, kalit, sahifalar, natijalar)                                                          |   ✅    |    ✅     |    —    |   —    |
| `admin/groups` (guruh, a'zolar, davomat)                                                                             |   ✅    |    ✅     |    —    |   —    |
| `admin/offline-tests` (CSV import)                                                                                   |   ✅    |    ✅     |    —    |   —    |
| `admin/tutor/chats` (o'quvchi suhbatlari)                                                                            |   ✅    |    ✅     |    —    |   —    |
| `admin/messages` (o'quvchi va ota-onalar bilan yozishma, T-358)                                                      |   ✅    |    ✅     |    —    |   —    |
| `admin/dashboard`, `admin/attention`                                                                                 |   ✅    |    ✅     |    —    |   —    |
| `admin/audit` (jurnal)                                                                                               |   ✅    |     —     |    —    |   —    |
| `admin/staff` (yordamchilar)                                                                                         |   ✅    |     —     |    —    |   —    |
| `admin/income`, `admin/income/forecast` (tushum, T-109, T-364)                                                       |   ✅    |     —     |    —    |   —    |
| `admin/salaries`, `admin/staff/:id/salary`, `admin/staff/:id/salaries` (yordamchilar oyligi, t1218)                  |   ✅    |     —     |    —    |   —    |
| `admin/transfer` (Ustoz platformasi uchun fayl va undagi sonlar, BR-E01)                                             |   ✅    |     —     |    —    |   —    |
| `admin/broadcast` (eʼlon, rasm, sinov, qaytarib olish; T-116, T-362)                                                 |   ✅    |     —     |    —    |   —    |
| `me/profile`, `me/name`, `me/stats`, `me/mistakes`, `me/recommendations`, `me/offline-results`                       |    —    |     —     |   ✅    |   —    |
| `topics/:id/attempts`, `attempts/*` (mavzu testi)                                                                    |    —    |     —     |   ✅    |   —    |
| `billing` (tarif tanlash, chek yuborish)                                                                             |    —    |     —     |   ✅    |   —    |
| `weekly`, `weekly-attempts/*`, `weekly-ranking`                                                                      |   ✅    |    ✅     |   ✅    |   —    |
| `mocks`, `mock-attempts/*`                                                                                           |   ✅    |    ✅     |   ✅    |   —    |
| `quick-tests`, `quick-attempts/*` (faqat o'ziga ochilgani, BR-QT05)                                                  |   ✅    |    ✅     |   ✅    |   —    |
| `tutor/chats` (AI yordamchi)                                                                                         |   ✅    |    ✅     |   ✅    |   —    |
| `me/children`, `me/children/:id` (ota-ona kabineti)                                                                  |    —    |     —     |    —    |   ✅   |
| `me/children/:id/billing` (farzand uchun toʻlov, T-120)                                                              |    —    |     —     |    —    |   ✅   |
| `me/messages` (ustozga yozish; ko'rish rejimida yuborilmaydi)                                                        |    —    |     —     |   ✅    |   ✅   |
| `auth/view` (ilovani o'quvchi yoki ota-ona ko'rinishida ochish, BR-A07)                                              |   ✅    |    ✅     |    —    |   —    |
| `auth/view` + `studentId` (o'quvchi ilovasini o'quvchi ko'zi bilan, faqat o'qish, 30 daqiqa, BR-A08)                 |   ✅    |     —     |    —    |   —    |
| `me`, `courses`, `lessons/:id`                                                                                       |   ✅    |    ✅     |   ✅    |   ✅   |
| `me/school` (davomat vazifa va izoh bilan, keyingi dars; BR-G02)                                                     |    —    |     —     |   ✅    |   —    |
| `me/parent-invite` (o'z ota-ona havolasi, BR-S11 oqimi)                                                              |    —    |     —     |   ✅    |   —    |

### Yordamchi huquqlari (T-198)

Ustoz yordamchini qo'shganda (yoki taklif havolasini yaratganda) bo'limlarni belgilaydi, keyin `PATCH admin/staff/:id` bilan o'zgartiradi. Huquq har so'rovda bazadan olinadi, o'zgarish darhol kuchga kiradi. Yuqoridagi jadvaldagi ASSISTANT ✅ faqat shu bo'lim berilgan bo'lsa amal qiladi, aks holda 403 `NO_PERMISSION`. Ustozga ta'sir qilmaydi.

| Huquq      | Endpoint'lar                                                                                                                                                           | Bot xabari                                          |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `CONTENT`  | `admin/courses`, `topics`, `lessons`, `questions`, `admin/trash`                                                                                                       | —                                                   |
| `TESTS`    | `admin/weekly`, `admin/mocks`, `admin/quick-tests`, `admin/exam-templates` o'qish                                                                                      | Haftalik tekshiruv navbati                          |
| `STUDENTS` | `admin/students`, `admin/parent-links`, `admin/messages`; botdagi guruh tugmasi va `/yangi` (T-196, T-197)                                                             | Yangi o'quvchi, ota-ona so'rovi, yozishmadagi xabar |
| `GROUPS`   | `admin/groups`, `admin/offline-tests`; `GET admin/students` (qidiruv) ham                                                                                              | —                                                   |
| `PAYMENTS` | `admin/payments`, naqd to'lov, `GET admin/plans`, `admin/groups/:id/payments`                                                                                          | Yangi to'lov cheki                                  |
| `CHATS`    | `admin/tutor` (o'quvchilar suhbatlari)                                                                                                                                 | —                                                   |
| `CASH`     | t1218: faqat naqd to'lov: `POST admin/students/:id/cash-payments`, `GET admin/plans`, `GET admin/payments/students` faqat `q` bilan (oxirgi to'lov va qarz ishlarisiz) | —                                                   |

Huquqsiz, hamma xodimda: `admin/dashboard`, `admin/attention`, `admin/stats`, `admin/advisor`, `admin/agent` (agent foydalanuvchining o'z tokeni bilan ishlaydi, shuning uchun huquqlar unda ham amal qiladi; T-200: modelga faqat ochiq bo'limlar asboblari beriladi, promptda ochiq bo'limlar aytiladi, e'lon asbobi faqat ustozda). Admin panel (T-199): Sozlamalar → Yordamchilar'da yangi yordamchi uchun bo'limlar belgilanadi (qidiruv va taklif havolasi uchun bitta tanlov), mavjud yordamchida "Huquqlar" tugmasi. Menyu, AI tablari va bosh sahifadagi havolalar (`/me` dagi huquqlar bo'yicha) faqat ochiq bo'limlarni ko'rsatadi. Huquq berilmasa (eski so'rovlar) hammasi beriladi. Migratsiyada mavjud yordamchilarga hammasi berilgan.

**To'lov statistikasini yashirish (t1218).** Sozlamalar → Yordamchilar'da "Toʻlov cheklari" ichidagi "Toʻlov statistikasini yashirish" belgisi `PAYMENTS` o'rniga `CASH` beradi. Shunda yordamchi o'quvchini qidirib naqd to'lov qabul qiladi, lekin tushum, prognoz, statistika, cheklar, qarzdorlar ro'yxati, eslatma, guruh to'lovlari 403 qaytaradi, o'quvchi kartasida to'lov tarixi bo'sh keladi, bot cheklar xabarini yubormaydi. Ro'yxatsiz `GET admin/payments/students` (q bo'sh) ham 403.

API ustoz va yordamchiga o'quvchi oqimlarining (haftalik, mock, yordamchi) bir qismini ochiq qoldiradi, lekin Mini App xodimni har doim admin panelga o'tkazadi (T-168).

## Ochiq (`@Public`) endpoint'lar

| Endpoint                                                                                                               | Himoya                                                                            |
| ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `POST auth/telegram`                                                                                                   | `initData` HMAC imzosi, 24 soatlik muddat (BR-A01), rate limit                    |
| `POST auth/admin-link`                                                                                                 | Bir martalik, 5 daqiqalik token (T-010)                                           |
| `GET health`                                                                                                           | Hech narsa qaytarmaydi, faqat holat                                               |
| `POST internal/*` (`admin-login-link`, `parent-code`, `parent-link`, `user-phone`, `student-pick`, `pending-students`) | Faqat bot: `InternalGuard` (`x-internal-key`, bot tokenidan hosil qilingan kalit) |

## Ma'lumot ko'rinishi bo'yicha qoidalar

- To'g'ri javob va namunaviy yechim o'quvchiga test topshirilguncha (haftalik va mockda oyna yopilguncha) yuborilmaydi (BR-Q01, BR-P03, BR-W08).
- AI shubhasi va signallar faqat `admin/weekly/:id/review` da (BR-W05).
- O'quvchi faqat o'z urinishini ko'radi, boshqaniki 404 (BR-P05). Ota-ona faqat tasdiqlangan farzandini (BR-PA01).
- Reytingda boshqalarning ismi qisqartirilgan (BR-W10).
- Audit jurnalida ism, telefon, javob kaliti va dars matni yo'q, faqat o'zgargan maydon nomlari (BR-C04, BR-S01, BR-Q01).
