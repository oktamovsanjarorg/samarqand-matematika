# 05: Ma'lumotlar modeli

> Manba: `packages/db/prisma/schema.prisma` (har modelda izoh bor). Bu hujjat umumiy xarita: aloqalar va muhim qoidalar.
> Vaqt `timestamptz`, ko'rsatishda `Asia/Tashkent`. ID'lar `cuid()`.

## Odamlar va kirish

```
User (role: STUDENT | PARENT | ASSISTANT | TEACHER, telegramId (qo'lda kiritilgan o'quvchida bo'sh, T-186), phone, isBlocked, lastSeenAt)
 ├─ StudentProfile (fullName, accessMode AUTO|FREE|CLOSED, acceptedAt, parentCode, groupId, parentPhones: ustoz yozgan ota-ona raqamlari, matchDeclinedAt: "hech biri emasman" (T-224), discountPct | discountUzs: shaxsiy chegirma (T-398, BR-B12))
 │    └─ ParentLink (parentId → User, status PENDING|APPROVED|REJECTED, phone, flags, rejectReason)
 ├─ Subscription (endsAt, reminderStage) ← Payment (status, amountUzs, receiptPath, submittedById: ota-ona yuborgan bo'lsa) ← Plan
 ├─ LoginToken (admin havolasi, 5 daqiqa, bir martalik)
 └─ AuditLog (actorId, action, entity, entityId, data)
AppSetting (kalit → JSON): karta, sozlamalar; `digest:<sana>`: ertalabki xulosa shu kuni yuborilgani (T-139, eskilari o'chiriladi)
```

- Haqiqiy ism `StudentProfile.fullName` da; `User.firstName` har kirishda Telegram'dan yangilanadi. Ism `personName()` bilan olinadi.
- To'liq kirish (BR-A04) hisoblanadi, saqlanmaydi: `accessMode` + `acceptedAt` + tasdiqlangan `ParentLink` + faol `Subscription` (`AccessService`).
- Arxiv (T-406, BR-S14): `StudentProfile.archivedAt`, `archiveReason` (FINISHED | LEFT | OTHER), `archivedGroupId`, `archivedJoinedAt`. Arxivda `groupId` doim null; guruh qo'yilsa `student_group_joined` trigger'i arxiv maydonlarini tozalaydi. «Hali oʻqiyapti» belgisi: `PaymentFollowUp.kind = STUDYING`.
- Telefon `User.phone` da, faqat Telegram kontakti orqali yoziladi (BR-S02).
- Yordamchilar oyligi (t1218): `User.salaryUzs` belgilangan summa (bo'sh: belgilanmagan). `StaffSalary` (staffId, month `YYYY-MM`, amountUzs, note, paidAt, paidById): bitta oyda bitta yozuv (`@@unique([staffId, month])`), yozuv bor = to'landi, bekor qilinsa o'chiriladi. Tushumda (`admin/income`) shu oyning `salariesUzs` xarajati va sof summa.

## Kontent va savollar

```
Course → Topic → Lesson (body: Markdown + LaTeX, videoUrl, isFree, isPublished)
           └──── Question (type, text, content, answer, solution, difficulty 1..3, skills[], isPublished)
```

- `order` ota ichida 0 dan; `reorder` endpoint'i bitta tranzaksiyada qayta yozadi.
- Ichi bo'sh bo'lmagan kurs yoki mavzu o'chmaydi (`onDelete: Restrict`, BR-C03).
- **`Question.answer` va `solution` alohida ustunlar.** O'quvchiga savol ko'rinishi tuzilganda bu ustunlar `select` qilinmaydi (BR-Q01). `answer` formati turga qarab `packages/shared/src/question.ts` dagi Zod sxemasida (`codec.ts` saqlash va o'qishni bajaradi).
- Testda ishlatilgan savol o'chirilmaydi (`Restrict`, BR-P05), nashrdan olinadi.
- `TrashItem` (entity, entityId, title, parentId, data, deletedBy): o'chirilgan kurs, mavzu, dars yoki savolning to'liq nusxasi (BR-C06). O'chirish bilan bitta tranzaksiyada yoziladi, ro'yxat ochilganda 30 kundan eskisi o'chiriladi. Faqat bo'sh yoki ishlatilmagan qator o'chgani uchun bitta qatorni tiklash yetarli.

## Testlar

| Test turi | Test                                  | Savollar                          | Urinish                                                                         | Javob                                               |
| --------- | ------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------- |
| Mavzu     | Topic                                 | Question (nashr)                  | `TopicAttempt` (`mistakesOnly`: xatolarni qayta ishlash, statistikaga kirmaydi) | `TopicAnswer` (savollar muzlatiladi, BR-P02)        |
| Haftalik  | `WeeklyTest`                          | `WeeklyQuestion`                  | `WeeklyAttempt` (bitta, BR-W02)                                                 | `WeeklyAnswer` + `SolutionPhoto` (1–3) + `AiReview` |
| Mock      | `MockTest` (shablon nusxasi bilan)    | `MockQuestion` (bo'lim, `raschB`) | `MockAttempt` (raw, scaled, deadline)                                           | `MockAnswer`                                        |
| Offline   | `OfflineTest` (fan bo'limlari, Rasch) | —                                 | `OfflineResult` (har savol javobi, ball, daraja, moslangan o'quvchi)            | —                                                   |

- `CheckResult`: `CORRECT`, `WRONG`, `MANUAL` (ustoz tekshiradi).
- Haftalik javobda ustoz qarori (`teacherPoints`, `teacherNote`, `reviewedBy`, `reviewedAt`) avtomatik natija va AI hukmidan ustun (BR-W06). `AiReview.suspected` faqat admin navbatida o'qiladi (BR-W05).
- Rejalashtiruvchi belgilar: `WeeklyTest.announcedAt`, `reminderStage` (0/1/2), `closedAt`; `MockTest.announcedAt`, `remindedAt` (T-118), `closedAt`, `raschN` (null bo'lsa taxminiy ball, BR-M05). Belgi bir marta, shartli `updateMany` bilan qo'yiladi.
- `ExamTemplate` bo'limlari va darajalari JSON'da; mock yaratilganda nusxa olinadi, shablon keyin o'zgarsa ham natija o'zgarmaydi (BR-M01).
- `WeeklyAttempt` va `MockAttempt` da `awayCount`, `awayMs` (T-193, BR-W11): test paytida ilovadan chiqish, faqat ustoz navbati va mock natijalarida o'qiladi.

## Guruhlar va davomat

```
Group (name, schedule, isActive, billingMode ROLLING|CALENDAR|TERM + billingDay | termEndsAt: to'lov turi, BR-B13) ← StudentProfile.groupId (bitta guruh, BR-G01)
Attendance (userId, groupId, date, status PRESENT|ABSENT|LATE, homework, note, markedBy, notifiedStatus, notifiedHomework, notifiedNote): o'quvchi va kun bo'yicha bitta (BR-G02); notified* o'quvchi va ota-onaga oxirgi yuborilgan xabar (BR-G03)
```

`notifiedStatus` ota-onaga yuborilgan holat: o'zgarsa "Tuzatish" xabari boradi (BR-G03).

## AI yordamchi

```
TutorChat (userId, mode PRACTICE|REVIEW|FREE, questionId, attemptId) → TutorMessage (role USER|ASSISTANT, text, provider)
```

`attemptId`: PRACTICE uchun `TopicAttempt.id`, REVIEW uchun `WeeklyAttempt.id`. Hamma suhbat saqlanadi (BR-T04).

PaymentFollowUp (T-361): qarzdor bilan ishlash (userId, kind CALL|PROMISE|REASON|REMIND, note, promisedAt, createdById).

## Yozishma (T-358)

```
DirectMessage (userId = suhbat egasi, direction IN|OUT, text, authorId = javob yozgan xodim, delivered, handledAt)
```

Javob kutayotgan xabar: `direction = IN` va `handledAt` bo'sh.

## E'lon (T-362)

Broadcast (matn, auditoriya, guruh, photo, recipients, sent, recalledAt) → BroadcastDelivery (userId, chatId, messageId; messageId bo'sh: yetmagan). Rejalashtirilgani BroadcastPlan da turadi.

## Fayllar

Rasmlar bazada emas, `MEDIA_DIR` da: `solutions/...` (yechim rasmlari), `receipts/...` (cheklar). Bazada nisbiy yo'l turadi. Rasmlar faqat ruxsat tekshirilgan endpoint orqali beriladi.

## Tez test (BR-QT)

- `QuickTest`: nom, savollar soni, bo'limlar (`sections` Json: oraliq, javob turi, variantlar, ball), kalit (`answerKey` Json, savol raqami - 1 indeksda, `keyVersion`), sahifa rasmlari (`pages`, `MEDIA_DIR/tests/<id>/...`), bankdan yig'ilgan testda savol nusxasi (`bank` Json: `[{id, text, options}]`, javobsiz; T-343), guruhlar, oyna, davomiylik, natija va javoblar siyosati, `publishedAt`, `announcedAt`.
- `QuickAttempt`: bitta o'quvchi — bitta urinish (`@@unique([testId, userId])`), javoblar (`{"1":"a"}`), muddat, ball, har savol holati (`states`) va qaysi kalit versiyasida baholangani.
- `QuickDraftPhoto` (T-404): urinishning qoralama rasmlari (yo'l, bayt); `QuickDraftReview`: urinish bo'yicha bitta AI tahlili (`status`, `tries`, `verdict` Json, `flagged`, ustozning `disagreed` belgisi). `QuickTest.draftRequired` — qoralama majburiy.

## Migratsiyalar

- Lokal: `pnpm db:migrate`. Production: API konteyneri ishga tushganda `prisma migrate deploy`.
- Qo'llangan migratsiya tahrirlanmaydi. Yangi ustun eski yozuvlar uchun to'g'ri qiymat bilan to'ldiriladi (masalan T-080 da ochilgan testlar `announcedAt` bilan belgilangan, aks holda eski testlar uchun xabar ketardi).
- CI sxema va migratsiyalar mosligini tekshiradi (Prisma drift).
