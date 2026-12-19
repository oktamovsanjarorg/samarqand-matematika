import type {
  QuickExpected,
  QuickGrade,
  QuickKey,
  QuickPolicy,
  QuickSection,
  QuickState,
  QuickTestInput,
} from "./quick";
import type { AdminDraftView } from "./draft-review";
import type { QuickBankQuestion } from "./quick-bank";

/** Tez test: API javoblari (ustoz va o'quvchi ko'rinishi). Kalit faqat ustozga (BR-QT01) */

export type QuickWindow = "draft" | "upcoming" | "open" | "closed";

export interface AdminQuickTestRow {
  id: string;
  title: string;
  questionCount: number;
  pageCount: number;
  /** T-343: savollar bankidan yig'ilgan (fayl kerak emas) */
  fromBank: boolean;
  /** Kalitda yozilmagan savollar soni (0 bo'lsa nashrga tayyor) */
  keyMissing: number;
  window: QuickWindow;
  opensAt: string | null;
  closesAt: string | null;
  submitted: number;
  createdAt: string;
}

export interface AdminQuickTestDetail extends QuickTestInput {
  id: string;
  key: QuickKey;
  keyVersion: number;
  pageCount: number;
  /** T-343: bankdan olingan savollar (bo'sh = fayl testi) */
  bank: QuickBankQuestion[];
  window: QuickWindow;
  publishedAt: string | null;
  announcedAt: string | null;
  submitted: number;
  /** Kimga ochiladi: guruh nomlari (bo'sh = hamma o'quvchi) */
  groupNames: string[];
}

export interface QuickPublishResult {
  publishedAt: string;
  sent: number;
}

export interface AdminQuickResultRow {
  attemptId: string;
  userId: string;
  name: string;
  groupName: string | null;
  submittedAt: string | null;
  score: number | null;
  maxScore: number | null;
  correct: number;
  wrong: number;
  blank: number;
  rank: number | null;
}

/** Savol tahlili (T-340): qancha to'g'ri, eng ko'p tanlangan xato javob */
export interface QuickItemStat {
  q: number;
  correctPct: number;
  answered: number;
  topWrong: { value: string; count: number } | null;
  expected: QuickExpected | null;
}

export interface AdminQuickResults {
  rows: AdminQuickResultRow[];
  average: number | null;
  items: QuickItemStat[];
}

/** O'quvchi javob varaqasi (T-340): ustozga har savol, javobi va kalit, siyosatdan qat'i nazar */
export interface AdminQuickSheet {
  attemptId: string;
  name: string;
  groupName: string | null;
  startedAt: string;
  submittedAt: string | null;
  score: number | null;
  maxScore: number | null;
  rows: { q: number; state: QuickState; yours: string | null; expected: QuickExpected | null }[];
  /** T-404: qoralama rasmlari va AI xulosasi (rasm bo'lmasa photos bo'sh) */
  draft: AdminDraftView;
}

/** O'quvchi ro'yxatidagi qator */
export interface StudentQuickRow {
  id: string;
  title: string;
  questionCount: number;
  durationMin: number | null;
  window: QuickWindow;
  opensAt: string | null;
  closesAt: string | null;
  attempt: { id: string; submitted: boolean; score: number | null; maxScore: number | null } | null;
}

/** Topshirish paytida: kalit yo'q, faqat bo'limlar va o'z javoblari */
export interface QuickAttemptView {
  id: string;
  testId: string;
  title: string;
  questionCount: number;
  sections: QuickSection[];
  pageCount: number;
  /** T-343: bankdan yig'ilgan testda savol matnlari (KaTeX), javobsiz; fayl testida bo'sh */
  bank: QuickBankQuestion[];
  answers: Record<string, string>;
  startedAt: string;
  deadlineAt: string | null;
  serverNow: string;
  submitted: boolean;
  /** T-404: yuklangan qoralama rasmlari (id) va majburiyligi */
  draftPhotos: string[];
  draftRequired: boolean;
}

export interface QuickResultView {
  attemptId: string;
  title: string;
  /** Natija siyosati ruxsat bermasa null (ustoz "yopilgach" yoki "ko'rsatilmasin" degan) */
  grade: QuickGrade | null;
  resultHint: string | null;
  rank: { place: number; of: number } | null;
  /** Javoblar siyosati ruxsat berganda: har savol, o'quvchi javobi va to'g'risi */
  review: { q: number; state: QuickState; yours: string | null; expected: QuickExpected }[] | null;
  submittedAt: string;
}

export const POLICY_LABELS: Record<QuickPolicy, string> = {
  NOW: "Darhol",
  AFTER_CLOSE: "Test yopilgach",
  NEVER: "Koʻrsatilmasin",
};
