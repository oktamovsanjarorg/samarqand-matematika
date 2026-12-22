import { z } from "zod";

/** T-406 (BR-S14): shuncha kundan beri to'lamagan o'quvchi ustozning "Ko'rib chiqish" ro'yxatiga chiqadi */
export const LONG_DEBT_DAYS = 30;
/** "Hali o'qiyapti" deb belgilangan o'quvchi ro'yxatga shuncha kundan keyin qaytadi (hali to'lamagan bo'lsa) */
export const STUDYING_SNOOZE_DAYS = 30;
/** Arxivdan shuncha soat ichida qaytarilsa, guruhga qo'shilgan vaqti ham avvalgidek qoladi */
export const ARCHIVE_UNDO_HOURS = 24;

export const ARCHIVE_REASONS = ["FINISHED", "LEFT", "OTHER"] as const;
export type ArchiveReason = (typeof ARCHIVE_REASONS)[number];
export const ARCHIVE_REASON_LABELS: Record<ArchiveReason, string> = {
  FINISHED: "Oʻqishni tugatgan",
  LEFT: "Kelmay qoʻygan",
  OTHER: "Boshqa sabab",
};

export interface StudentArchive {
  at: string;
  reason: ArchiveReason;
  /** Arxivdan oldingi guruhi; guruh o'chirilgan yoki guruhsiz bo'lsa null */
  groupName: string | null;
}

const userIds = z.array(z.string().min(1)).min(1).max(200);
export const studentArchiveBody = z.object({ userIds, reason: z.enum(ARCHIVE_REASONS) });
export type StudentArchiveInput = z.infer<typeof studentArchiveBody>;
export const studentRestoreBody = z.object({ userIds });
/** studying: false — "Hali o'qiyapti" belgisini qaytarib olish */
export const studyingBody = z.object({ userIds, studying: z.boolean() });

export interface ArchiveResult {
  /** Haqiqatan o'zgarganlar: "Qaytarish" faqat shularga */
  userIds: string[];
}
export interface RestoreResult extends ArchiveResult {
  /** Eski guruhi o'chirilgan yoki tugatilgan: guruhga qo'lda qo'shish kerak */
  ungrouped: number;
}

/** Uzoq qarzdor qatori: qaror uchun dalillar */
export interface DebtReviewRow {
  id: string;
  name: string;
  phone: string | null;
  parentPhone: string | null;
  groupName: string | null;
  /** Necha kundan beri to'lamagan */
  days: number;
  /** false: hali biror marta to'lamagan (kunlar guruhga qo'shilganidan) */
  paidBefore: boolean;
  /** Oxirgi kelgan darsi (YYYY-MM-DD); davomatda kelgani yo'q bo'lsa null */
  lastCame: string | null;
  /** Oxirgi 30 kunda necha marta kelgan */
  came30: number;
}
