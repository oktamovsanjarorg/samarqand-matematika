import type { TransferFile } from "@samarqand/shared";
import type { XlsxCell } from "./xlsx";

/** T-417: test, savol, eʼlon, oylik va rasm varaqlari uchun namuna va uni Excel'dan qayta yig'ish (faqat testda) */
const at = "2026-12-01T20:00:00+00:00";
const gone = "2026-12-20T05:00:00+00:00";
/** Uch katakka bo'linadigan uzun JSON */
const long = { text: "b".repeat(70_000), kalit: ["a", 2] };

type Parts =
  | "broadcasts"
  | "plannedBroadcasts"
  | "lessons"
  | "salaries"
  | "papers"
  | "absences"
  | "tests"
  | "attempts"
  | "answers"
  | "questions"
  | "examTemplates"
  | "settings"
  | "photos";

const notice = {
  audience: "all" as const,
  groups: ["1-guruh"],
  groupIds: ["g1"],
  author: "Ustoz",
  createdAt: at,
};
export const testParts: Pick<TransferFile, Parts> = {
  broadcasts: [
    { ...notice, id: "e1", text: "Dars bor", photo: true, recipients: 3, sent: 2, recalledAt: at },
  ],
  plannedBroadcasts: [
    { ...notice, id: "e2", text: "Reja", photo: false, appButton: true, sendAt: at, deletedAt: gone },
  ],
  lessons: [
    {
      ...{ id: "l1", courseId: "k1", topicId: "m1", course: "Kurs", courseText: "Izoh", topic: "Mavzu" },
      ...{ title: "Dars", body: "Matn", videoUrl: null, isFree: true, isPublished: false, announcedAt: at },
      ...{ courseCreatedAt: at, topicCreatedAt: at, createdAt: at, deletedAt: gone },
    },
  ],
  salaries: [
    {
      ...{ id: "h1", staffId: "x1", staff: "Yordamchi", month: "2026-11", amount: 900_000, note: "Noyabr" },
      ...{ paidAt: at, paidBy: "Ustoz", deletedAt: gone },
    },
  ],
  papers: [
    {
      ...{ id: "t", title: "Sinov", date: "2026-12-08", groups: ["1-guruh", "2-guruh"], questions: 4 },
      ...{ scoring: "PLAIN", scaleMax: 4, publishedAt: at, author: "Ustoz", createdAt: at, data: long },
      deletedAt: null,
    },
  ],
  absences: [
    {
      ...{ id: "y1", testId: "t", studentId: "Anvar", title: "Sinov", date: "2026-12-08", note: "Kasal" },
      ...{ parents: 2, notifiedAt: at, deletedAt: null },
    },
  ],
  tests: [
    {
      ...{ id: "w1", kind: "QUICK", title: "Tez", groups: [], opensAt: at, closesAt: null, published: true },
      ...{ author: null, createdAt: at, data: { answerKey: ["a"] }, deletedAt: gone },
    },
  ],
  attempts: [
    {
      ...{ id: "u1", studentId: "Ochirilgan", kind: "WEEKLY", testId: "w2", title: "Haftalik", correct: 3 },
      ...{ score: 2.5, startedAt: at, submittedAt: null, data: { awayCount: 1 }, deletedAt: gone },
    },
  ],
  answers: [
    {
      ...{
        attemptId: "u1",
        questionId: "q1",
        order: 0,
        result: "WRONG",
        teacherPoints: 1,
        teacherNote: "Yaxshi",
      },
      ...{ reviewedBy: "Ustoz", reviewedAt: at, data: { response: { value: "4" } }, deletedAt: gone },
    },
  ],
  questions: [
    {
      ...{ id: "q1", topicId: "m1", topic: "Mavzu", type: "NUMERIC", text: "2 + 2 = ?", difficulty: 1 },
      ...{ isPublished: true, createdAt: at, data: { answer: { value: "4" } }, deletedAt: null },
    },
  ],
  examTemplates: [
    {
      ...{ id: "s1", name: "Milliy", durationMin: 150, scaleMax: 75, isActive: true, createdAt: at },
      data: { sections: [], grades: [] },
    },
  ],
  settings: [{ key: "offline.sections", value: { questionCount: 45 } }],
  photos: [
    {
      ...{ kind: "ai", id: "a1", n: 1, chatId: "c", questionId: null, file: "ai/a1.jpg", createdAt: at },
      deletedAt: null,
    },
    {
      ...{ kind: "ai", id: null, n: 1, chatId: "c", questionId: null, file: "ai/b2.png", createdAt: at },
      deletedAt: gone,
    },
  ],
};

type Row = Record<string, XlsxCell>;
const list = (v: XlsxCell | undefined, by: string) => (v ? String(v).split(by) : []);
const ha = (v: XlsxCell | undefined) => v === "ha";
const data = (r: Row): unknown => JSON.parse([r.data, r.data2, r.data3].map((x) => x ?? "").join(""));

/** Faylni qabul qiladigan dastur shunday o'qiydi: ustun nomi bo'yicha, uzun JSON kataklari ulanadi */
export function rebuiltTests(read: (sheet: string) => Row[]) {
  const notices = (r: Row) => ({
    ...{ ...r, text: r["Matn"], photo: r["Rasm"] === "rasm", groupIds: list(r.groupIds, ",") },
    groups: list(r["Guruhlar"], ", "),
  });
  return {
    broadcasts: read("Eʼlonlar").map((r) => ({
      ...{ ...notices(r), author: r["Yuborgan"], recipients: r["Oluvchilar"], sent: r["Yetib bordi"] },
    })),
    plannedBroadcasts: read("Rejadagi eʼlonlar").map((r) => ({
      ...{ ...notices(r), author: r["Yozgan"], appButton: ha(r.appButton) },
    })),
    lessons: read("Darslar").map((r) => ({
      ...{ ...r, course: r["Kurs"], topic: r["Mavzu"], title: r["Dars"], body: r["Matni"] },
      ...{ videoUrl: r["Video"], isFree: ha(r["Bepul"]), isPublished: ha(r["Eʼlon qilingan"]) },
    })),
    salaries: read("Ish haqi").map((r) => ({
      ...{ ...r, staff: r["Yordamchi"], month: r["Oy"], amount: r["Summa, soʻm"], note: r["Izoh"] },
      paidBy: r["Bergan"],
    })),
    papers: read("Qogʻoz testlar").map((r) => ({
      ...{ ...r, title: r["Test"], date: r["Sana"], groups: list(r["Guruhlar"], ", ") },
      ...{ questions: r["Savollar soni"], scoring: r["Baholash"] === "Rasch" ? "RASCH" : "PLAIN" },
      ...{ scaleMax: r["Eng yuqori ball"], author: r["Yuklagan"], data: data(r) },
    })),
    absences: read("Testga kelmaganlar").map((r) => ({
      ...{ ...r, title: r["Test"], date: r["Sana"], note: r["Izoh"], parents: r["Xabar olgan ota-onalar"] },
    })),
    tests: read("Testlar").map((r) => ({
      ...{ ...r, title: r["Test"], groups: list(r["Guruhlar"], ", "), published: ha(r["Eʼlon qilingan"]) },
      ...{ author: r["Yaratgan"], data: data(r) },
    })),
    attempts: read("Onlayn testlar").map((r) => ({
      ...{ ...r, title: r["Test"], correct: r["Toʻgʻri javob"], score: r["Ball"], data: data(r) },
    })),
    answers: read("Onlayn javoblar").map((r) => ({
      ...{ ...r, order: Number(r["Savol №"]) - 1, teacherPoints: r["Ustoz bali"], data: data(r) },
      ...{ teacherNote: r["Ustoz izohi"], reviewedBy: r["Tekshirgan"] },
    })),
    questions: read("Savollar").map((r) => ({
      ...{ ...r, topic: r["Mavzu"], text: r["Savol"], type: r["Turi"], difficulty: r["Qiyinligi"] },
      ...{ isPublished: ha(r["Eʼlon qilingan"]), data: data(r) },
    })),
    examTemplates: read("Imtihon shablonlari").map((r) => ({
      ...{ ...r, name: r["Shablon"], durationMin: r["Daqiqa"], scaleMax: r["Eng yuqori ball"] },
      ...{ isActive: ha(r["Faol"]), data: data(r) },
    })),
    settings: read("Sozlamalar").map((r) => ({ key: r.key, value: data(r) })),
    photos: read("Rasmlar").map((r) => ({ ...r, file: r["Fayl"] })),
  };
}
