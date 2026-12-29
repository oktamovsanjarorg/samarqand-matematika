import { z } from "zod";
import {
  offlineSections,
  type OfflineRasch,
  type OfflineSection,
  type OfflineSectionScore,
} from "./offline-sections";

/**
 * Offline (qog'ozda yozilgan) test (T-180, T-181, BR-G04): skaner eksporti yoki Q1..Qn matritsadan
 * har savol javobi olinadi, ball va daraja Rasch bilan (faol imtihon shabloni), fan bo'limlari ustozdan.
 * Fayl Excel yoki CSV: admin brauzerda CSV matnga o'giradi.
 */
export const OFFLINE_MAX_ROWS = 500;

/** Telefonni solishtirish uchun: oxirgi 9 raqam (998 kodisiz) */
export const phoneKey = (p: string | null | undefined) => {
  const d = (p ?? "").replace(/\D/g, "");
  return d.length >= 9 ? d.slice(-9) : null;
};

const csv = z.string().min(1, "Fayl boʻsh").max(900_000, "Fayl juda katta");

/**
 * T-310: tahlil turi, ustoz yuklashdan oldin tanlaydi. PLAIN: har to'g'ri javob 1 ball (eng ko'pi savollar
 * soni), daraja yo'q. RASCH: qiyin savol og'irroq, shkala va darajalar imtihon shablonidan (BR-M05)
 */
export const OFFLINE_SCORINGS = ["PLAIN", "RASCH"] as const;
export type OfflineScoring = (typeof OFFLINE_SCORINGS)[number];

const testDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Sana YYYY-MM-DD koʻrinishida");

/** T-284: test bir nechta guruhga yozilishi mumkin; birinchisi asosiy */
export const offlinePreviewInput = z.object({
  csv,
  groupIds: z.array(z.string().min(1).max(40)).max(20).default([]),
  scoring: z.enum(OFFLINE_SCORINGS).default("RASCH"),
  /** Test sanasi: ball formulasi shunga qarab tanlanadi (BR-M05) */
  date: testDate.optional(),
});

export type OfflinePreviewInput = z.infer<typeof offlinePreviewInput>;

export const offlineImportInput = offlinePreviewInput.extend({
  title: z.string().trim().min(2, "Nom kamida 2 belgi").max(120),
  date: testDate,
  /** Fan bo'limlari; bo'sh bo'lsa skaner bo'limlari (savol turlari) olinadi */
  sections: offlineSections,
});
export type OfflineImportInput = z.infer<typeof offlineImportInput>;

export const offlineSectionsBody = z.object({ sections: offlineSections });
/** T-388: swap — o'quvchi shu testda boshqa qatorda bo'lsa, ikki qator o'quvchilari almashadi */
export const offlineMatchBody = z.object({
  userId: z.string().min(1).nullable(),
  swap: z.boolean().optional(),
});

export type OfflineMatchBy = "phone" | "name";

export interface OfflinePreviewRow {
  line: number;
  name: string;
  phone: string | null;
  correct: number;
  percent: number;
  score: number;
  grade: string | null;
  match: { userId: string; name: string; by: OfflineMatchBy } | null;
}

export interface OfflinePreview {
  format: "omr" | "matrix";
  /** Skanerdagi imtihon nomi: test nomi uchun taklif */
  exam: string | null;
  questionCount: number;
  /** Fayldagi bo'limlar (skaner: savol turlari) */
  fileSections: OfflineSection[];
  /** Ustozning oxirgi marta yozgan fan bo'limlari, savol soni mos bo'lsa */
  savedSections: OfflineSection[] | null;
  scoring: OfflineScoring;
  scaleMax: number;
  /** Savol qiyinligi hisobga olindimi (30+ qatnashchi) */
  calibrated: boolean;
  rows: OfflinePreviewRow[];
}

export interface AdminOfflineTestRow {
  id: string;
  title: string;
  date: string;
  groupName: string | null;
  questionCount: number;
  count: number;
  matched: number;
  avgPercent: number | null;
  avgScore: number | null;
  scaleMax: number;
  scoring: OfflineScoring;
  notifiedAt: string | null;
  /** T-264: null bo'lsa natijani o'quvchi va ota-ona hali ko'rmaydi */
  publishedAt: string | null;
}

export interface AdminOfflineResultRow {
  id: string;
  rank: number;
  line: number;
  name: string;
  phone: string | null;
  userId: string | null;
  userName: string | null;
  answers: string;
  correct: number;
  wrong: number;
  blank: number;
  percent: number;
  score: number;
  grade: string | null;
  notifiedAt: string | null;
}

export interface AdminOfflineTestDetail extends AdminOfflineTestRow {
  format: "omr" | "matrix";
  sections: OfflineSection[];
  rasch: OfflineRasch;
  stats: {
    median: number | null;
    /** 0–9, 10–19, … 90–100 foiz */
    buckets: { label: string; count: number }[];
    /** Daraja bo'yicha soni (oxirgisi: darajasiz) */
    grades: { label: string; count: number }[];
    questions: { q: number; correctPct: number; blankPct: number }[];
    sections: { title: string; questions: number[]; avgPercent: number }[];
  };
  rows: AdminOfflineResultRow[];
}

/** Bir nechta offline test bo'yicha reyting (faqat moslangan o'quvchilar) */
export interface OfflineRankingRow {
  userId: string;
  name: string;
  groupName: string | null;
  tests: number;
  /**
   * T-310: natija foizi (ball / eng ko'p ball): testlar har xil hisoblangan bo'lishi mumkin (oddiy yoki
   * Rasch), shuning uchun reyting foiz bo'yicha
   */
  avgResult: number;
  bestResult: number;
  lastResult: number;
}

/** O'quvchi (va ota-ona) ko'radigan natija: ro'yxatda */
export interface StudentOfflineResult {
  id: string;
  title: string;
  date: string;
  questionCount: number;
  correct: number;
  percent: number;
  score: number;
  scaleMax: number;
  grade: string | null;
  place: number;
  participants: number;
  /** Milliy sertifikat hisobi, qatnashchi 30 dan kam: ball dastlabki (BR-M05) */
  approx: boolean;
}

export interface StudentOfflineDetail extends StudentOfflineResult {
  wrong: number;
  blank: number;
  answers: string;
  /** Har savoldan olingan ball (to'g'ri yechilgan savollarga og'irligiga qarab) */
  points: number[];
  sections: OfflineSectionScore[];
  avgPercent: number;
}

/** T-267: o'quvchini barcha offline testlardan qidirish natijasi */
export interface OfflineFindRow {
  resultId: string;
  testId: string;
  title: string;
  date: string;
  /** Fayldagi ism */
  name: string;
  userId: string | null;
  userName: string | null;
  score: number;
  scaleMax: number;
  percent: number;
  grade: string | null;
  place: number;
  participants: number;
}

/** T-283: offline test guruhidagi, natijasi yo'q (testga kelmagan) o'quvchi */
export interface OfflineAbsentRow {
  userId: string;
  name: string;
  /** Tasdiqlangan ota-onalar soni: 0 bo'lsa xabar boradigan odam yo'q */
  parents: number;
  /** Ota-onasiga ogohlantirish yuborilgan payt; null: hali yuborilmagan */
  notifiedAt: string | null;
}

/** T-283: kelmaganlar ota-onasiga ogohlantirish: kimga va ustoz izohi (ixtiyoriy) */
export const offlineAbsentBody = z.object({
  userIds: z.array(z.string().min(1).max(40)).min(1, "Hech kim tanlanmagan").max(500),
  note: z.string().trim().max(300).optional(),
});
export type OfflineAbsentInput = z.infer<typeof offlineAbsentBody>;
export type OfflineAbsentResult = { students: number; parents: number };
