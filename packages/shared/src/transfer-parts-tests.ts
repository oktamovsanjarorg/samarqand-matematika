import { z } from "zod";
import { At, Id, Int, Text, trash } from "./transfer-parts";

/**
 * T-417 (BR-E01): testlar, savollar va rasmlar ro'yxati. `data`: bazadagi qatorning alohida ustun qilinmagan qolgan
 * qismi, JSON: o'quvchi javoblari, kalit, bo'limlar. Odam uchun kerakli maydonlar alohida ustunda
 */
const Data = z.record(z.string(), z.unknown());

/** Onlayn test urinishi: mavzu mashqi, haftalik test, mock, tez test */
export const attempt = z.object({
  id: Id,
  studentId: Id,
  kind: z.enum(["TOPIC", "WEEKLY", "MOCK", "QUICK"]),
  /** Test (TOPIC da mavzu) id si */
  testId: Id,
  title: z.string(),
  correct: Int.nullable(),
  score: z.number().nullable(),
  startedAt: At,
  submittedAt: At.nullable(),
  data: Data,
  ...trash,
});

/** Urinishdagi bitta savolga javob; tez testniki urinishning `data` sida */
export const answer = z.object({
  attemptId: Id,
  questionId: Id,
  order: Int,
  result: z.enum(["CORRECT", "WRONG", "MANUAL"]).nullable(),
  teacherPoints: Int.nullable(),
  teacherNote: Text,
  reviewedBy: Text,
  reviewedAt: At.nullable(),
  data: Data,
  ...trash,
});

/** Haftalik, mock va tez test */
export const test = z.object({
  id: Id,
  kind: z.enum(["WEEKLY", "MOCK", "QUICK"]),
  title: z.string(),
  groups: z.array(z.string()),
  opensAt: At.nullable(),
  closesAt: At.nullable(),
  published: z.boolean(),
  author: Text,
  createdAt: At,
  data: Data,
  ...trash,
});

/** Savollar banki */
export const question = z.object({
  id: Id,
  topicId: Id,
  topic: Text,
  type: z.string(),
  text: z.string(),
  difficulty: Int,
  isPublished: z.boolean(),
  createdAt: At,
  data: Data,
  ...trash,
});

export const examTemplate = z.object({
  id: Id,
  name: z.string(),
  durationMin: Int,
  scaleMax: z.number(),
  isActive: z.boolean(),
  createdAt: At,
  data: Data,
});

/** Qog'oz test: natijalari `results` da, testId orqali */
export const paper = z.object({
  id: Id,
  title: z.string(),
  date: z.iso.date(),
  groups: z.array(z.string()),
  questions: Int,
  scoring: z.string(),
  scaleMax: z.number(),
  publishedAt: At.nullable(),
  author: Text,
  createdAt: At,
  data: Data,
  ...trash,
});

/** Qog'oz testga kelmagani ota-onasiga aytilgan o'quvchi */
export const absence = z.object({
  id: Id,
  testId: Id,
  studentId: Id,
  title: z.string(),
  date: z.iso.date(),
  note: Text,
  parents: Int,
  notifiedAt: At,
  ...trash,
});

/** Ustoz sozlamalari: qog'oz test bo'limlari, to'lov usuli. Karta raqami kirmaydi */
export const setting = z.object({ key: z.string(), value: Data });

/** Rasm turi: rasmlar faylida ham, «Rasmlar» varag'ida ham shu nom (RASMLAR-SHAKL.md) */
export const PHOTO_KINDS = ["ai", "elon", "reja", "chek", "yechim", "qoralama", "sahifa"] as const;

/** Rasm qaysi yozuvniki. `file`: rasmlar faylidagi yo'li; id null: AI ga yuklangan, lekin xabari yuborilmagan */
export const photo = z.object({
  kind: z.enum(PHOTO_KINDS),
  id: Id.nullable(),
  n: Int.min(1),
  chatId: Id.nullable(),
  questionId: Id.nullable(),
  file: z.string().regex(/^[a-z]+\/[\w-]{1,200}\.[a-z]{3,4}$/),
  createdAt: At,
  ...trash,
});
