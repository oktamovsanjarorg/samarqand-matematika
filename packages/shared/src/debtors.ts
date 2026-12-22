import { z } from "zod";

/** Qarzdor bilan ishlash (T-361, BR-B10): xodim nima qilgani va qachon to'lashga va'da berilgani */
export const FOLLOW_UP_KINDS = ["CALL", "PROMISE", "REASON", "REMIND", "STUDYING"] as const;
export type FollowUpKind = (typeof FOLLOW_UP_KINDS)[number];
export const FOLLOW_UP_LABELS: Record<FollowUpKind, string> = {
  CALL: "Qoʻngʻiroq qilindi",
  PROMISE: "Vaʼda berdi",
  REASON: "Sababi",
  REMIND: "Botdan eslatildi",
  STUDYING: "Hali oʻqiyapti",
};
export const FOLLOW_UP_NOTE_MAX = 300;
/** Bir o'quvchiga eslatma shundan tez takrorlanmaydi */
export const REMIND_GAP_HOURS = 20;

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Sanani tanlang")
  .refine((v) => !Number.isNaN(Date.parse(v)), "Sana notoʻgʻri");
const note = z.string().trim().max(FOLLOW_UP_NOTE_MAX, `Izoh ${FOLLOW_UP_NOTE_MAX} belgidan oshmasin`);

export const followUpInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("CALL"), note: note.default("") }),
  z.object({ kind: z.literal("PROMISE"), note: note.default(""), promisedAt: day }),
  z.object({ kind: z.literal("REASON"), note: note.min(1, "Sababini yozing") }),
]);
export type FollowUpInput = z.input<typeof followUpInput>;

export interface FollowUpView {
  id: string;
  kind: FollowUpKind;
  note: string | null;
  /** YYYY-MM-DD, faqat PROMISE */
  promisedAt: string | null;
  by: string | null;
  createdAt: string;
}

export const debtRemindInput = z.object({ userIds: z.array(z.string().min(1)).min(1).max(200) });
export interface DebtRemindResult {
  /** Eslatma o'quvchining o'ziga yoki ota-onasiga yetgan o'quvchilar */
  sent: number;
  /** Yetmadi: botda yo'q yoki bloklagan */
  unreachable: number;
  /** O'tkazib yuborildi: to'lagan, cheki tekshirilmoqda yoki yaqinda eslatilgan */
  skipped: number;
}

/** Va'da kuni o'tdi (YYYY-MM-DD, Toshkent bugungi kuni bilan solishtiriladi) */
export const promiseBroken = (f: Pick<FollowUpView, "promisedAt"> | null, today: string) =>
  !!f?.promisedAt && f.promisedAt < today;
