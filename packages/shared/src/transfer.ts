import { z } from "zod";

/**
 * T-408 (BR-E01): ustozning hamma ma'lumoti. API shuni beradi, panel undan Excel yasaydi (admin: lib/transfer-book.ts).
 * Excel'ni Ustoz platformasi ham o'qiydi, shuning uchun maydon yoki ustun o'zgarsa versiya ham ikki tomonda birga
 * o'zgaradi. skd/1 (JSON) dan farqi: Excel va guruhdan chiqqan o'quvchining oxirgi guruhi. Sxemada yo'q maydon tushmaydi.
 */
export const TRANSFER_FORMAT = "skd/2";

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
  /** Guruhdan chiqqan bo'lsa oxirgi guruhi (o'chirilgan bo'lishi ham mumkin); saqlanmagan bo'lsa null */
  lastGroup: z.object({ id: Id, name: z.string().trim().min(1).max(200) }).nullable(),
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

export type TransferStudent = TransferFile["students"][number];

/** STUDYING: faol guruhda; ARCHIVED: guruhi arxivda; LEFT: guruhdan chiqqan; NONE: hech qachon o'qimagan yoki begona */
export type TransferStatus = "STUDYING" | "ARCHIVED" | "LEFT" | "NONE";

/** Har o'quvchining holati: guruhsiz odam faqat o'qigani izi bo'lsa (oldingi guruh, to'lov, davomat, natija) tugatgan */
export function transferStatuses(f: TransferFile): Map<string, TransferStatus> {
  const active = new Set(f.groups.filter((g) => g.isActive).map((g) => g.id));
  const traced = new Set([...f.payments, ...f.attendance, ...f.results].map((x) => x.studentId));
  const of = (s: TransferStudent): TransferStatus => {
    if (!s.accepted) return "NONE";
    if (s.groupId) return active.has(s.groupId) ? "STUDYING" : "ARCHIVED";
    return s.lastGroup || traced.has(s.id) ? "LEFT" : "NONE";
  };
  return new Map(f.students.map((s) => [s.id, of(s)]));
}

export interface TransferCounts {
  groups: number;
  archivedGroups: number;
  /** O'qiyotgan va tugatganlar; qabul qilinmagan begona va hech qachon o'qimaganlar sanalmaydi */
  students: number;
  /** Shundan tugatganlar: guruhdan chiqqan yoki guruhi arxivda */
  finished: number;
  parents: number;
  attendance: number;
  payments: number;
  results: number;
}

/** `POST admin/transfer`: fayl nomi (kengaytmasiz), ichidagi sonlar va ma'lumot */
export interface TransferDownload {
  name: string;
  counts: TransferCounts;
  file: TransferFile;
}

/** Sahifadagi sonlar Excel varaqlaridagi qatorlarga teng */
export function transferCounts(f: TransferFile): TransferCounts {
  const statuses = [...transferStatuses(f).values()];
  const studying = statuses.filter((s) => s === "STUDYING").length;
  const students = statuses.filter((s) => s !== "NONE").length;
  return {
    groups: f.groups.length,
    archivedGroups: f.groups.filter((g) => !g.isActive).length,
    students,
    finished: students - studying,
    parents: new Set(f.parents.map((p) => p.id)).size,
    attendance: f.attendance.length,
    payments: f.payments.length,
    results: f.results.length,
  };
}
