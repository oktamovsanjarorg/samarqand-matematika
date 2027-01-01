import { z } from "zod";
import * as part from "./transfer-parts";
import * as tests from "./transfer-parts-tests";

/**
 * T-408 (BR-E01): ustozning hamma ma'lumoti. API shuni beradi, panel undan Excel yasaydi (admin: lib/transfer-book.ts).
 * Excel'ni Ustoz platformasi ham o'qiydi, shuning uchun bor ustun o'zgarsa versiya ham ikki tomonda birga o'zgaradi;
 * yangi varaq yoki ustun qo'shilsa (T-410) versiya qoladi. Bo'limlar shakli: transfer-parts.ts.
 */
export const TRANSFER_FORMAT = "skd/2";

export const transferFile = z.object({
  format: z.literal(TRANSFER_FORMAT),
  exportedAt: part.At,
  /** Guruhda narx yozilmagan bo'lsa: faol tarif narxi */
  planPriceUzs: part.Sum.nullable(),
  groups: z.array(part.group),
  students: z.array(part.student),
  parents: z.array(part.parent),
  others: z.array(part.other),
  payments: z.array(part.payment),
  subscriptions: z.array(part.subscription),
  followUps: z.array(part.followUp),
  attendance: z.array(part.attendance),
  results: z.array(part.result),
  papers: z.array(tests.paper),
  absences: z.array(tests.absence),
  attempts: z.array(tests.attempt),
  answers: z.array(tests.answer),
  tests: z.array(tests.test),
  questions: z.array(tests.question),
  examTemplates: z.array(tests.examTemplate),
  messages: z.array(part.message),
  broadcasts: z.array(part.broadcast),
  plannedBroadcasts: z.array(part.plannedBroadcast),
  deliveries: z.array(part.delivery),
  aiMessages: z.array(part.aiMessage),
  lessons: z.array(part.lesson),
  plans: z.array(part.plan),
  salaries: z.array(part.salary),
  settings: z.array(tests.setting),
  photos: z.array(tests.photo),
});
export type TransferFile = z.infer<typeof transferFile>;
/** Fayldagi bitta qator: TransferRow<"students"> */
export type TransferRow<
  K extends { [P in keyof TransferFile]: TransferFile[P] extends unknown[] ? P : never }[keyof TransferFile],
> = TransferFile[K][number];

/**
 * STUDYING: faol guruhda; ARCHIVED: guruhi arxivda; LEFT: guruhdan chiqqan; DELETED: o'chirilgan (axlat qutisida);
 * NONE: hech qachon o'qimagan yoki begona
 */
export type TransferStatus = "STUDYING" | "ARCHIVED" | "LEFT" | "DELETED" | "NONE";

/** Har o'quvchining holati: guruhsiz odam faqat o'qigani izi bo'lsa (oldingi guruh, to'lov, davomat, natija) tugatgan */
export function transferStatuses(f: TransferFile): Map<string, TransferStatus> {
  const active = new Set(f.groups.filter((g) => g.isActive).map((g) => g.id));
  const traced = new Set([...f.payments, ...f.attendance, ...f.results].map((x) => x.studentId));
  const of = (s: TransferRow<"students">): TransferStatus => {
    if (s.deletedAt) return "DELETED";
    if (!s.accepted) return "NONE";
    if (s.groupId) return active.has(s.groupId) ? "STUDYING" : "ARCHIVED";
    return s.lastGroup || traced.has(s.id) ? "LEFT" : "NONE";
  };
  return new Map(f.students.map((s) => [s.id, of(s)]));
}

export interface TransferCounts {
  groups: number;
  archivedGroups: number;
  deletedGroups: number;
  /** O'qiyotgan, tugatgan va o'chirilganlar; qabul qilinmagan va hech qachon o'qimaganlar «Qoʻshimcha» varag'ida */
  students: number;
  /** Shundan tugatganlar: guruhdan chiqqan yoki guruhi arxivda */
  finished: number;
  deletedStudents: number;
  parents: number;
  attendance: number;
  payments: number;
  /** Shundan hisobga kirmaydigani: tasdiqlanmagan yoki o'chirilgan */
  voidPayments: number;
  results: number;
  messages: number;
  aiMessages: number;
  broadcasts: number;
  subscriptions: number;
}

/** Bitta rasm fayli chegarasi (T-418): botlar faylni ko'pi bilan 20 MB gacha yuklab ola oladi */
export const PHOTO_PART_BYTES = 18 * 1024 * 1024;
export const PHOTO_FORMAT = "skd-rasmlar/1";

/** `GET admin/transfer/photos`: nechta rasm, necha faylda. `at`: shu lahzadagi to'plam, hamma qism shu bilan so'raladi */
export interface TransferPhotos {
  at: string;
  count: number;
  /** Yozuvi bor, fayli diskda topilmagan */
  missing: number;
  bytes: number;
  parts: number;
}

/** `POST admin/transfer/photos/:part`. chat: bot ustozning o'z chatiga yuboradi; file: brauzerga */
export const transferPhotoInput = z.object({ at: part.At, to: z.enum(["chat", "file"]) });
export type TransferPhotoInput = z.infer<typeof transferPhotoInput>;

/** `POST admin/transfer`: fayl nomi (kengaytmasiz), ichidagi sonlar va ma'lumot */
export interface TransferDownload {
  name: string;
  counts: TransferCounts;
  file: TransferFile;
}

/** Sahifadagi sonlar Excel varaqlaridagi qatorlarga teng */
export function transferCounts(f: TransferFile): TransferCounts {
  const statuses = [...transferStatuses(f).values()];
  const count = (...of: TransferStatus[]) => statuses.filter((s) => of.includes(s)).length;
  return {
    groups: f.groups.length,
    archivedGroups: f.groups.filter((g) => !g.isActive && !g.deletedAt).length,
    deletedGroups: f.groups.filter((g) => g.deletedAt).length,
    students: count("STUDYING", "ARCHIVED", "LEFT", "DELETED"),
    finished: count("ARCHIVED", "LEFT"),
    deletedStudents: count("DELETED"),
    parents: new Set(f.parents.map((p) => p.id)).size,
    attendance: f.attendance.length,
    payments: f.payments.length,
    voidPayments: f.payments.filter((p) => p.deletedAt || p.status !== "APPROVED").length,
    results: f.results.length,
    messages: f.messages.length,
    aiMessages: f.aiMessages.length,
    broadcasts: f.broadcasts.length,
    subscriptions: f.subscriptions.length,
  };
}
