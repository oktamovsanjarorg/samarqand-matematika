import type { TransferFile, TransferRow } from "@samarqand/shared";
import { DATA, byKeys, col, dataCells, day, tech, yes, type Look, type Section } from "./transfer-format";

/** T-417: testlar, savollar, javoblar va rasmlar ro'yxati. Yozuvi yo'q bo'lim uchun varaq ochilmaydi */
const papersSheet = (f: TransferFile): Section => ({
  name: "Qogʻoz testlar",
  days: f.papers.map((t) => t.date),
  note: "Natijalari «Test natijalari» varagʻida",
  columns: [
    ...[col("Test"), col("Sana", "date"), col("Guruhlar"), col("Savollar soni", "int"), col("Baholash")],
    ...[col("Eng yuqori ball", "decimal"), col("Eʼlon qilingan", "date"), col("Yuklagan")],
    ...[col("Oʻchirilgan sana", "date"), ...tech("id", "publishedAt", "createdAt", "deletedAt"), ...DATA],
  ],
  rows: f.papers.map((t) => [
    ...[t.title, t.date, t.groups.join(", "), t.questions, t.scoring === "RASCH" ? "Rasch" : "Oddiy"],
    ...[t.scaleMax, day(t.publishedAt), t.author, day(t.deletedAt), t.id, t.publishedAt, t.createdAt],
    ...[t.deletedAt, ...dataCells(t.data)],
  ]),
});

const absencesSheet = (f: TransferFile, look: Look): Section => ({
  name: "Testga kelmaganlar",
  days: f.absences.map((a) => a.date),
  columns: [
    ...[col("Oʻquvchi"), col("Guruh"), col("Test"), col("Sana", "date"), col("Izoh")],
    ...[col("Xabar olgan ota-onalar", "int"), col("Oʻchirilgan sana", "date")],
    ...tech("id", "testId", "studentId", "notifiedAt", "deletedAt"),
  ],
  rows: f.absences.map((a) => {
    const student = look.student(a.studentId);
    return [
      ...[student.name, student.group, a.title, a.date, a.note, a.parents, day(a.deletedAt)],
      ...[a.id, a.testId, a.studentId, a.notifiedAt, a.deletedAt],
    ];
  }),
});

const KIND = { TOPIC: "Mavzu mashqi", WEEKLY: "Haftalik test", MOCK: "Mock imtihon", QUICK: "Tez test" };

const testsSheet = (f: TransferFile): Section => ({
  name: "Testlar",
  days: f.tests.map((t) => day(t.createdAt)),
  note: "Ilovada ishlanadigan testlar: savollari va javoblar kaliti yashirin ustunda",
  columns: [
    ...[col("Test"), col("Turi"), col("Guruhlar"), col("Ochilishi", "date"), col("Yopilishi", "date")],
    ...[col("Eʼlon qilingan"), col("Yaratgan"), col("Oʻchirilgan sana", "date")],
    ...[...tech("id", "kind", "opensAt", "closesAt", "createdAt", "deletedAt"), ...DATA],
  ],
  rows: f.tests.map((t) => [
    ...[t.title, KIND[t.kind], t.groups.join(", "), day(t.opensAt), day(t.closesAt), yes(t.published)],
    ...[t.author, day(t.deletedAt), t.id, t.kind, t.opensAt, t.closesAt, t.createdAt, t.deletedAt],
    ...dataCells(t.data),
  ]),
});

function attemptsSheet(f: TransferFile, look: Look): Section {
  return {
    name: "Onlayn testlar",
    days: f.attempts.map((a) => day(a.startedAt)),
    columns: [
      ...[col("Oʻquvchi"), col("Guruh"), col("Turi"), col("Test"), col("Boshlagan", "date")],
      ...[col("Topshirgan", "date"), col("Toʻgʻri javob", "int"), col("Ball", "decimal")],
      ...[col("Oʻchirilgan sana", "date"), ...tech("id", "studentId", "kind", "startedAt", "submittedAt")],
      ...[...tech("testId", "deletedAt"), ...DATA],
    ],
    rows: f.attempts.map((a) => {
      const student = look.student(a.studentId);
      return [
        ...[student.name, student.group, KIND[a.kind], a.title, day(a.startedAt), day(a.submittedAt)],
        ...[a.correct, a.score, day(a.deletedAt), a.id, a.studentId, a.kind, a.startedAt, a.submittedAt],
        ...[a.testId, a.deletedAt, ...dataCells(a.data)],
      ];
    }),
  };
}

const RESULT = { CORRECT: "Toʻgʻri", WRONG: "Notoʻgʻri", MANUAL: "Ustoz tekshiradi" };

function answersSheet(f: TransferFile, look: Look): Section {
  const attempts = new Map(f.attempts.map((a) => [a.id, a]));
  const texts = new Map(f.questions.map((q) => [q.id, q.text]));
  const row = (a: TransferRow<"answers">) => {
    const attempt = attempts.get(a.attemptId);
    return [
      ...[attempt ? look.student(attempt.studentId).name : null, attempt?.title ?? null, a.order + 1],
      ...[texts.get(a.questionId) ?? null, a.result && RESULT[a.result], a.teacherPoints, a.teacherNote],
      ...[a.reviewedBy, a.attemptId, a.questionId, a.result, a.reviewedAt, a.deletedAt, ...dataCells(a.data)],
    ];
  };
  return {
    name: "Onlayn javoblar",
    days: f.answers.map((a) => day(attempts.get(a.attemptId)?.startedAt ?? null)),
    note: "Har savolga berilgan javob; tez test javoblari «Onlayn testlar» varagʻining yashirin ustunida",
    columns: [
      ...[col("Oʻquvchi"), col("Test"), col("Savol №", "int"), col("Savol", "long"), col("Natija")],
      ...[col("Ustoz bali", "int"), col("Ustoz izohi"), col("Tekshirgan")],
      ...[...tech("attemptId", "questionId", "result", "reviewedAt", "deletedAt"), ...DATA],
    ],
    rows: [...f.answers]
      .sort(
        byKeys(
          (a) => a.attemptId,
          (a) => a.order,
        ),
      )
      .map(row),
  };
}

const questionsSheet = (f: TransferFile): Section => ({
  name: "Savollar",
  days: f.questions.map((q) => day(q.createdAt)),
  note: "Savollar banki: variantlar, toʻgʻri javob va yechim yashirin ustunda",
  columns: [
    ...[col("Mavzu"), col("Savol", "long"), col("Turi"), col("Qiyinligi", "int"), col("Eʼlon qilingan")],
    ...[col("Oʻchirilgan sana", "date"), ...tech("id", "topicId", "createdAt", "deletedAt"), ...DATA],
  ],
  rows: f.questions.map((q) => [
    ...[q.topic, q.text, q.type, q.difficulty, yes(q.isPublished), day(q.deletedAt)],
    ...[q.id, q.topicId, q.createdAt, q.deletedAt, ...dataCells(q.data)],
  ]),
});

const templatesSheet = (f: TransferFile): Section => ({
  name: "Imtihon shablonlari",
  days: f.examTemplates.map((t) => day(t.createdAt)),
  columns: [
    ...[col("Shablon"), col("Daqiqa", "int"), col("Eng yuqori ball", "decimal"), col("Faol")],
    ...[...tech("id", "createdAt"), ...DATA],
  ],
  rows: f.examTemplates.map((t) => [
    ...[t.name, t.durationMin, t.scaleMax, yes(t.isActive), t.id, t.createdAt, ...dataCells(t.data)],
  ]),
});

const SETTING: Record<string, string> = {
  "offline.sections": "Qogʻoz test boʻlimlari",
  "billing.options": "Toʻlov usuli",
};

const settingsSheet = (f: TransferFile): Section => ({
  name: "Sozlamalar",
  days: [],
  note: "Karta raqami kirmaydi",
  columns: [col("Sozlama"), ...tech("key"), ...DATA],
  rows: f.settings.map((s) => [SETTING[s.key] ?? s.key, s.key, ...dataCells(s.value)]),
});

const PHOTO: Record<TransferRow<"photos">["kind"], string> = {
  ...{ ai: "AI suhbat", elon: "Eʼlon", reja: "Rejadagi eʼlon", chek: "Toʻlov cheki" },
  ...{ yechim: "Haftalik test yechimi", qoralama: "Tez test qoralamasi", sahifa: "Tez test sahifasi" },
};

const photosSheet = (f: TransferFile): Section => ({
  name: "Rasmlar",
  days: f.photos.map((p) => day(p.createdAt)),
  note: "Rasmlarning oʻzi alohida ZIP fayllarda: shu sahifadagi «Rasmlarni yuklab olish» tugmasi",
  columns: [
    ...[col("Turi"), col("Sana", "date"), col("Fayl"), col("Oʻchirilgan sana", "date")],
    ...tech("kind", "id", "n", "chatId", "questionId", "createdAt", "deletedAt"),
  ],
  rows: f.photos.map((p) => [
    ...[PHOTO[p.kind], day(p.createdAt), p.file, day(p.deletedAt)],
    ...[p.kind, p.id, p.n, p.chatId, p.questionId, p.createdAt, p.deletedAt],
  ]),
});

export function testSections(f: TransferFile, look: Look): Section[] {
  return [
    ...[papersSheet(f), absencesSheet(f, look), testsSheet(f), attemptsSheet(f, look), answersSheet(f, look)],
    ...[questionsSheet(f), templatesSheet(f), settingsSheet(f), photosSheet(f)],
  ].filter((s) => s.rows.length);
}
