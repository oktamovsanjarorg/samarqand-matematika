import { z } from "zod";
import { BROADCAST_AUDIENCES } from "./broadcast";
import { GROUP_BILLING_MODES } from "./group-billing";

/** T-408, T-410 (BR-E01): ma'lumotlar fayli bo'limlari. Sxemada yo'q maydon faylga tushmaydi */
export const Id = z.string().min(1).max(64);
export const At = z.iso.datetime({ offset: true });
export const Sum = z.number().int().min(0).max(100_000_000);
export const Text = z.string().nullable();
export const Int = z.number().int();
const TelegramId = z
  .string()
  .regex(/^\d{1,18}$/)
  .nullable();
/** O'chirilgan bo'lsa qachon (axlat qutisidan olingan yozuv), bazada turgan bo'lsa null */
export const trash = { deletedAt: At.nullable() };
/** Telegram profilidagi ism va raqam: hamma odamda bir xil */
const person = { telegramId: TelegramId, firstName: z.string(), lastName: Text, username: Text, phone: Text };
/** Hisobning o'zi: roli, xodim bo'lsa huquqi va oyligi, bloklangani (T-417) */
const account = {
  role: z.enum(["STUDENT", "PARENT", "ASSISTANT", "TEACHER"]),
  permissions: z.array(z.string()),
  salaryUzs: Sum.nullable(),
  isBlocked: z.boolean(),
  blockedReason: Text,
  lastSeenAt: At.nullable(),
  /** Hisob ochilgan vaqt (o'quvchi profili keyinroq yaratilgan bo'lishi mumkin) */
  registeredAt: At,
};

export const group = z.object({
  id: Id,
  name: z.string().trim().min(1).max(200),
  schedule: Text,
  priceUzs: Sum.nullable(),
  isActive: z.boolean(),
  /** To'lov turi; o'chirilgan guruhda saqlanmagan bo'lishi mumkin */
  billingMode: z.enum(GROUP_BILLING_MODES).nullable(),
  billingDay: Int.nullable(),
  termEndsAt: z.iso.date().nullable(),
  createdAt: At,
  ...trash,
});

export const student = z.object({
  /** User.id */
  id: Id,
  ...person,
  ...account,
  fullName: Text,
  accepted: z.boolean(),
  acceptedAt: At.nullable(),
  acceptedBy: Text,
  access: z.enum(["AUTO", "FREE", "CLOSED"]),
  groupId: Id.nullable(),
  /**
   * Guruhi yo'q bo'lsa oxirgi guruhi (o'chirilgan bo'lishi ham mumkin); saqlanmagan bo'lsa null. Bir nechtasidan
   * biri ekani aniq, qaysisi noma'lum bo'lsa: id "a|b", nomi "A yoki B"
   */
  lastGroup: z.object({ id: z.string().min(1).max(200), name: z.string().trim().min(1).max(400) }).nullable(),
  joinedAt: At.nullable(),
  discountPct: Int.min(0).max(100).nullable(),
  discountUzs: Sum.nullable(),
  parentPhones: z.array(z.string()),
  createdAt: At,
  ...trash,
});

/** Ulanish: `id` ota-onaning User.id si, ikki farzandi bo'lsa ikki qator */
export const parent = z.object({
  id: Id,
  studentId: Id,
  ...person,
  ...account,
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  /** Ulanishda Telegram tasdiqlagan raqam, shubha belgilari va ustoz qarori (T-417) */
  linkPhone: Text,
  flags: z.array(z.string()),
  reviewedBy: Text,
  reviewedAt: At.nullable(),
  rejectReason: Text,
  createdAt: At,
  ...trash,
});

/** O'quvchi ham, ulangan ota-ona ham bo'lmaganlar: xodimlar va botga kirib to'xtaganlar */
export const other = z.object({
  id: Id,
  ...person,
  ...account,
  createdAt: At,
});

/** startsAt..endsAt: to'lov ochgan davr */
export const payment = z.object({
  id: Id,
  studentId: Id,
  amount: Sum,
  method: z.enum(["CASH", "CARD"]),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]),
  note: Text,
  plan: Text,
  /** Chek rasmi bor: o'zi rasmlar faylida */
  receipt: z.boolean(),
  submittedBy: Text,
  reviewedBy: Text,
  reviewedAt: At.nullable(),
  paidAt: At,
  startsAt: At.nullable(),
  endsAt: At.nullable(),
  ...trash,
});

export const subscription = z.object({
  id: Id,
  studentId: Id,
  paymentId: Id.nullable(),
  plan: Text,
  startsAt: At,
  endsAt: At,
  createdAt: At.nullable(),
  ...trash,
});

/** Qarzdor bilan ishlash yozuvi (BR-B10) */
export const followUp = z.object({
  id: Id,
  studentId: Id,
  kind: z.enum(["CALL", "PROMISE", "REASON", "REMIND"]),
  note: Text,
  promisedAt: z.iso.date().nullable(),
  author: Text,
  createdAt: At,
  ...trash,
});

export const attendance = z.object({
  studentId: Id,
  groupId: Id,
  date: z.iso.date(),
  status: z.enum(["PRESENT", "LATE", "ABSENT"]),
  homework: z.enum(["DONE", "PARTIAL", "NOT_DONE"]).nullable(),
  note: Text,
  markedBy: Text,
  ...trash,
});

/** Qog'oz test natijasi. `studentId` null: fayldagi qator o'quvchiga biriktirilmagan, ismi `name` da */
export const result = z.object({
  id: Id,
  testId: Id,
  studentId: Id.nullable(),
  name: z.string(),
  /** Fayldagi qator raqami va telefon */
  line: Int,
  phone: Text,
  title: z.string(),
  date: z.iso.date(),
  published: z.boolean(),
  correct: Int.min(0),
  wrong: Int.min(0),
  percent: z.number(),
  blank: Int.min(0),
  questions: Int.min(1),
  score: z.number(),
  grade: Text,
  /** Har savolga bitta harf: c to'g'ri, w xato, b bo'sh */
  answers: z.string(),
  ...trash,
});

/** Ustoz bilan yozishma. Havoladagi kirish kodlari serverda yulduzchaga almashtirilgan */
export const message = z.object({
  id: Id,
  userId: Id,
  direction: z.enum(["IN", "OUT"]),
  bot: z.boolean(),
  authorId: Id.nullable(),
  text: z.string(),
  delivered: z.boolean(),
  /** IN: xodim javob bergan yoki "javob shart emas" degan payt */
  handledAt: At.nullable(),
  createdAt: At,
  ...trash,
});

export const broadcast = z.object({
  id: Id,
  text: z.string(),
  audience: z.enum(BROADCAST_AUDIENCES),
  /** Tanlangan guruhlar nomi; bo'sh: hamma guruh */
  groups: z.array(z.string()),
  groupIds: z.array(Id),
  photo: z.boolean(),
  recipients: Int,
  sent: Int,
  author: Text,
  recalledAt: At.nullable(),
  createdAt: At,
});
/** Hali yuborilmagan (rejalashtirilgan) e'lon */
export const plannedBroadcast = broadcast
  .omit({ recipients: true, sent: true, recalledAt: true })
  .extend({ appButton: z.boolean(), sendAt: At, ...trash });
export const delivery = z.object({ broadcastId: Id, userId: Id, delivered: z.boolean() });

/** AI yordamchi bilan suhbat xabari (BR-T04: ustoz ko'radi) */
export const aiMessage = z.object({
  id: Id,
  chatId: Id,
  userId: Id,
  role: z.enum(["USER", "ASSISTANT"]),
  text: z.string(),
  photo: z.boolean(),
  /** Suhbat turi va qaysi savol ustida: PRACTICE, REVIEW, FREE */
  mode: z.string(),
  questionId: Id.nullable(),
  attemptId: Text,
  chatCreatedAt: At,
  createdAt: At,
  ...trash,
});

/** Kurs → mavzu → dars; darsi yo'q kurs yoki mavzu ham bitta qator */
export const lesson = z.object({
  id: Id,
  courseId: Id,
  topicId: Id.nullable(),
  course: z.string(),
  courseText: Text,
  topic: Text,
  title: Text,
  body: Text,
  videoUrl: Text,
  isFree: z.boolean().nullable(),
  isPublished: z.boolean(),
  announcedAt: At.nullable(),
  courseCreatedAt: At,
  topicCreatedAt: At.nullable(),
  createdAt: At,
  ...trash,
});

export const plan = z.object({
  id: Id,
  name: z.string(),
  priceUzs: Sum,
  durationDays: Int,
  description: Text,
  isActive: z.boolean(),
  createdAt: At,
});

export const salary = z.object({
  id: Id,
  staffId: Id,
  staff: z.string(),
  month: z.string(),
  amount: Sum,
  note: Text,
  paidAt: At,
  paidBy: Text,
  ...trash,
});
