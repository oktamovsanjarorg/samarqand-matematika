import { z } from "zod";

/**
 * T-408 (BR-E01): "Ustoz platformasi uchun fayl". Shakli Ustoz tomonidagi qabul qiluvchi bilan AYNAN bir xil
 * (ustoz-platform: modules/transfer/transfer.file.ts, scripts/skd/export.sql). Maydon qo'shilsa yoki o'zgarsa
 * versiya (`skd/1`) ham ikki tomonda birga o'zgaradi. Sxemada yo'q maydon faylga tushmaydi.
 */
export const TRANSFER_FORMAT = "skd/1";

const Id = z.string().min(1).max(64);
const At = z.iso.datetime({ offset: true });
const Sum = z.number().int().min(0).max(100_000_000);
const TelegramId = z
  .string()
  .regex(/^\d{1,18}$/)
  .nullable();
/** Telegram profilidagi ism va raqam: o'quvchida ham, ota-onada ham bir xil */
const person = {
  telegramId: TelegramId,
  firstName: z.string(),
  lastName: z.string().nullable(),
  username: z.string().nullable(),
  phone: z.string().nullable(),
};

const group = z.object({
  id: Id,
  name: z.string().trim().min(1).max(200),
  schedule: z.string().nullable(),
  priceUzs: Sum.nullable(),
  isActive: z.boolean(),
  createdAt: At,
});

const student = z.object({
  /** User.id */
  id: Id,
  ...person,
  isBlocked: z.boolean(),
  fullName: z.string().nullable(),
  accepted: z.boolean(),
  access: z.enum(["AUTO", "FREE", "CLOSED"]),
  groupId: Id.nullable(),
  joinedAt: At.nullable(),
  discountPct: z.number().int().min(0).max(100).nullable(),
  discountUzs: Sum.nullable(),
  createdAt: At,
});

/** Tasdiqlangan ulanish: `id` ota-onaning User.id si, ikki farzandi bo'lsa ikki qator */
const parent = z.object({ id: Id, studentId: Id, ...person });

/** Faqat tasdiqlangan to'lov; startsAt..endsAt u ochgan davr */
const payment = z.object({
  id: Id,
  studentId: Id,
  amount: Sum.min(1),
  method: z.enum(["CASH", "CARD"]),
  paidAt: At,
  startsAt: At.nullable(),
  endsAt: At.nullable(),
});

const attendance = z.object({
  studentId: Id,
  groupId: Id,
  date: z.iso.date(),
  status: z.enum(["PRESENT", "LATE", "ABSENT"]),
  homework: z.enum(["DONE", "PARTIAL", "NOT_DONE"]).nullable(),
  note: z.string().nullable(),
});

const result = z.object({
  id: Id,
  studentId: Id,
  title: z.string(),
  date: z.iso.date(),
  correct: z.number().int().min(0),
  questions: z.number().int().min(1),
});

export const transferFile = z.object({
  format: z.literal(TRANSFER_FORMAT),
  exportedAt: At,
  /** Guruhda narx yozilmagan bo'lsa: faol tarif narxi */
  planPriceUzs: Sum.nullable(),
  groups: z.array(group),
  students: z.array(student),
  parents: z.array(parent),
  payments: z.array(payment),
  attendance: z.array(attendance),
  results: z.array(result),
});
export type TransferFile = z.infer<typeof transferFile>;

export interface TransferCounts {
  groups: number;
  students: number;
  parents: number;
  attendance: number;
  payments: number;
  results: number;
}

/** `POST admin/transfer`: fayl nomi, ichidagi sonlar va faylning o'zi */
export interface TransferDownload {
  name: string;
  counts: TransferCounts;
  file: TransferFile;
}

/**
 * Ustozga ko'rsatiladigan sonlar: Ustoz platformasi qabul qiladiganlari. U qabul qilinmagan begona yozuvlarni va hech
 * qanday yozuvi yo'q guruhsizlarni o'tkazib yuboradi, shuning uchun ular bu yerda ham sanalmaydi.
 */
export function transferCounts(f: TransferFile): TransferCounts {
  const active = new Set([...f.payments, ...f.attendance, ...f.results].map((x) => x.studentId));
  const students = new Set(
    f.students.filter((s) => s.accepted && (s.groupId !== null || active.has(s.id))).map((s) => s.id),
  );
  const own = <T extends { studentId: string }>(rows: T[]) => rows.filter((r) => students.has(r.studentId));
  return {
    groups: f.groups.length,
    students: students.size,
    parents: new Set(own(f.parents).map((p) => p.id)).size,
    attendance: own(f.attendance).length,
    payments: own(f.payments).length,
    results: own(f.results).length,
  };
}
