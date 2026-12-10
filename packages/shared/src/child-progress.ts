import type { AttendanceStatus, HomeworkStatus } from "./groups";

/**
 * Farzandning o'sishi (T-350, BR-PA02): haftalar va oylar bo'yicha natija, davomat va uy vazifasi.
 * Kun, hafta (dushanbadan) va oy Toshkent vaqti bo'yicha.
 */
export const CHILD_PROGRESS_WEEKS = 8;
export const CHILD_PROGRESS_MONTHS = 6;
/** "Butun davr" jadvalidagi oylar chegarasi (T-355) */
export const CHILD_HISTORY_MONTHS = 36;

export const CHILD_RESULT_KINDS = {
  topic: "Mavzu testi",
  quick: "Test",
  weekly: "Haftalik test",
  mock: "Mock imtihon",
  offline: "Offline test",
} as const;
export type ChildResultKind = keyof typeof CHILD_RESULT_KINDS;

export interface ChildResultRow {
  /** Ro'yxat kaliti: "<tur>-<id>" */
  key: string;
  kind: ChildResultKind;
  title: string;
  /** "YYYY-MM-DD" */
  date: string;
  score: number;
  max: number;
  /** Foiz; topshirmagan yoki tekshiriladigan savoli yo'q bo'lsa null (o'rtachaga kirmaydi) */
  percent: number | null;
  /** Yopilgan haftalik testni topshirmagan */
  missed: boolean;
}

export interface ChildPeriod {
  /** Davr boshi "YYYY-MM-DD": hafta uchun dushanba, oy uchun 1-kun */
  start: string;
  /** Topshirilgan testlar soni */
  tests: number;
  /** Testlar foizining o'rtachasi (har test teng); natija bo'lmasa null */
  averagePercent: number | null;
  /** Kechikkan ham "keldi" */
  attendance: { came: number; late: number; absent: number };
  homework: { done: number; partial: number; notDone: number };
}

/** Kundalikning bir kuni: davomat belgisi */
export interface ChildDayMark {
  /** "YYYY-MM-DD" */
  date: string;
  status: AttendanceStatus;
  homework: HomeworkStatus | null;
  /** Ustoz izohi: faqat ota-onaga xabar qilib yuborilgani (BR-G03) */
  note: string | null;
}

export interface ChildProgress {
  /** Eskidan yangiga; oxirgisi joriy hafta */
  weeks: ChildPeriod[];
  /** Eskidan yangiga; oxirgisi joriy oy */
  months: ChildPeriod[];
  /** Butun davr (T-355): birinchi yozuvdan bugungacha; start: o'sha birinchi kun */
  total: ChildPeriod;
  /** Butun davrning hamma oylari, eskidan yangiga */
  history: ChildPeriod[];
  /** Butun davrdagi davomat kunlari, eskidan yangiga */
  days: ChildDayMark[];
  /** Butun davrdagi hamma natijalar, yangisi birinchi */
  results: ChildResultRow[];
}

/** Tez test natijasi (T-350): faqat ustoz siyosati natijani ochgan bo'lsa (BR-QT01) */
export interface ChildQuickRow {
  id: string;
  title: string;
  submittedAt: string;
  score: number;
  maxScore: number;
}
