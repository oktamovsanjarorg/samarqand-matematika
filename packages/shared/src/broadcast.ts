import { z } from "zod";
import { NAME_TAG } from "./broadcast-text";

/** Ustozdan e'lon (T-116): kimga yuboriladi */
export const BROADCAST_AUDIENCES = ["students", "parents", "all", "unlinked"] as const;
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number];
export const BROADCAST_AUDIENCE_LABELS: Record<BroadcastAudience, string> = {
  students: "Oʻquvchilarga",
  parents: "Ota-onalarga",
  all: "Oʻquvchi va ota-onalarga",
  unlinked: "Ota-onasi ulanmagan oʻquvchilarga",
};

/** T-137: "ota-onasi ulanmagan" tanlanganda taklif qilinadigan matn (ustoz o'zgartirishi mumkin) */
export const UNLINKED_REMINDER_TEXT =
  "Assalomu alaykum! Ota-onangiz natijalaringiz va davomatingizni koʻrib turishi uchun ularni ulang: botga /ota yuboring va kelgan havolani ota-onangizga joʻnating.";

export const BROADCAST_MAX = 2000;
/** Rasm izohi Telegram'da 1024 belgigacha: sarlavha va ismga joy qoladi */
export const BROADCAST_PHOTO_MAX = 800;
export const BROADCAST_NAME_MAX = 3;
/** Telegram bot xabarini shu muddatgacha o'chirishga ruxsat beradi */
export const RECALL_HOURS = 48;

const content = z.object({
  text: z.string().trim().min(1, "Matn boʻsh").max(BROADCAST_MAX, `Matn ${BROADCAST_MAX} belgidan oshmasin`),
  /** Xabar ostida "Ilovani ochish" tugmasi (T-130) */
  appButton: z.boolean().optional(),
  /** Yuklangan rasm (POST admin/broadcast/photo javobidagi nom) */
  photo: z
    .string()
    .regex(/^[0-9a-f-]{36}\.(jpg|png|webp)$/, "Rasm notoʻgʻri")
    .nullish(),
});
const target = z.object({
  audience: z.enum(BROADCAST_AUDIENCES),
  /** Faqat shu guruh o'quvchilari (va ularning ota-onalari); bo'lmasa hammasi */
  groupId: z.string().min(1).max(40).nullable(),
  /** Bir nechta guruh (t1218). Bo'sh yoki yo'q: `groupId` ishlaydi (eski kliyentlar) */
  groupIds: z.array(z.string().min(1).max(40)).max(100).optional(),
});
/** Tanlangan guruhlar: `groupIds`, bo'lmasa eski `groupId`; bo'sh = hamma guruh */
export function targetGroups(t: { groupId: string | null; groupIds?: string[] | undefined }): string[] {
  if (t.groupIds?.length) return [...new Set(t.groupIds)];
  return t.groupId ? [t.groupId] : [];
}
/** Bot xabari Telegram chegarasidan oshmasin: aks holda hech kimga yetmaydi */
const fits = (v: { text: string; photo?: string | null }, ctx: z.RefinementCtx) => {
  if (v.photo && v.text.length > BROADCAST_PHOTO_MAX)
    ctx.addIssue({ code: "custom", message: `Rasm bilan matn ${BROADCAST_PHOTO_MAX} belgidan oshmasin` });
  if (v.text.split(NAME_TAG).length - 1 > BROADCAST_NAME_MAX)
    ctx.addIssue({ code: "custom", message: `${NAME_TAG} koʻpi bilan ${BROADCAST_NAME_MAX} marta yoziladi` });
};

/** "Menga sinov": faqat yozayotgan ustozning o'ziga */
export const broadcastTest = content.superRefine(fits);
export type BroadcastContent = z.infer<typeof content>;

/** dryRun: faqat qabul qiluvchilar sonini qaytaradi (yuborishdan oldin tasdiqlash uchun) */
export const broadcastInput = content.merge(target).extend({ dryRun: z.boolean() }).superRefine(fits);
export type BroadcastInput = z.infer<typeof broadcastInput>;

export interface BroadcastResult {
  recipients: number;
  /** Telegram qabul qilgan xabarlar (botni bloklaganlarga yetmaydi); dryRun da 0 */
  sent: number;
  /** BR-S13: `recipients` ichidan botga ulanmaganlar (qo'lda kiritilgan): ularga xabar bormaydi */
  offBot: number;
}

/** Yuborilgan e'lonlar tarixi (T-117, T-362) */
export interface BroadcastLogRow {
  id: string;
  at: string;
  audience: BroadcastAudience;
  /** null: barcha guruhlar; o'chirilgan guruh bo'lsa "o'chirilgan guruh" */
  groupName: string | null;
  recipients: number;
  sent: number;
  text: string;
  photo: string | null;
  recalledAt: string | null;
  /** Hali qaytarib olsa bo'ladi (RECALL_HOURS ichida, yetganlari bor) */
  canRecall: boolean;
}

/** Kimga yetdi, kimga yo'q: yetmaganlar birinchi */
export interface BroadcastDeliveryRow {
  userId: string;
  name: string;
  role: "STUDENT" | "PARENT";
  ok: boolean;
}
export interface BroadcastRecallResult {
  removed: number;
  /** Telegram o'chirmadi (muddati o'tgan yoki chat yopilgan) */
  failed: number;
}

/** T-289: e'lonni oldindan rejalashtirish (ko'pi bilan shuncha kun keyinga) */
export const SCHEDULE_MAX_DAYS = 30;

export const broadcastSchedule = content
  .merge(target)
  .extend({ sendAt: z.string().datetime({ offset: true, message: "Vaqt notoʻgʻri" }) })
  .superRefine(fits);
export type BroadcastSchedule = z.infer<typeof broadcastSchedule>;

/** Yuborilishini kutayotgan e'lon */
export interface ScheduledBroadcastRow {
  id: string;
  text: string;
  audience: BroadcastAudience;
  groupName: string | null;
  appButton: boolean;
  photo: string | null;
  sendAt: string;
}
