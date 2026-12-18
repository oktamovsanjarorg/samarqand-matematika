import { z } from "zod";

/** Oy bo'yicha statistika (T-162): "YYYY-MM", Toshkent vaqti */
export const statsMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Oy YYYY-MM koʻrinishida");

export interface MonthStats {
  month: string;
  students: {
    total: number;
    /** Shu oyda qabul qilinganlar */
    newThisMonth: number;
    /** Shu oyda mavzu yoki haftalik test topshirganlar */
    active: number;
  };
  attendance: {
    /** (keldi + kechikdi) / belgilangan, foiz; davomat olinmagan bo'lsa null */
    rate: number | null;
    marks: number;
    absent: number;
    byGroup: { groupId: string; name: string; days: number; rate: number | null; absent: number }[];
  };
  topicTests: { attempts: number; correctPercent: number | null };
  weekly: { tests: number; submitted: number; avgPercent: number | null };
  /** Eng yaxshi 5 o'quvchi: mavzu testlarida kamida 20 ta javob, to'g'ri foizi bo'yicha */
  top: { userId: string; name: string; percent: number; answers: number }[];
  /** Oxirgi 8 hafta (eskidan yangiga), dushanbadan: topshirilgan mavzu va haftalik testlar, faol o'quvchilar */
  weeks: { start: string; topicTests: number; weeklyTests: number; activeStudents: number }[];
}

export const STATS_TOP_MIN_ANSWERS = 20;

/** Ochiq sahifa (T-166, landing): faqat bot havolasi va nashr qilingan kontent soni, shaxsiy ma'lumot yo'q */
export interface LandingInfo {
  botLink: string | null;
  content: { topics: number; lessons: number; questions: number };
}

/** To'lov statistikasi (T-211): faqat ustozga (BR-B05). Tushum tasdiqlangan kuni bo'yicha, T-109 bilan bir xil */
export interface PaymentStats {
  month: string;
  /** Tanlangan oy va undan oldingi oylar (PAYMENT_STATS_MONTHS ta), eskidan yangiga */
  months: { month: string; sumUzs: number; count: number }[];
  /** Tanlangan oyda to'laganlar: birinchi marta to'laganlar va avval ham to'lab, uzaytirganlar */
  payers: { first: number; renewed: number };
  /** Tanlangan oyda yuborilgan cheklar, hozirgi holati bo'yicha */
  receipts: { approved: number; rejected: number; pending: number };
  /** Eng oxirgi obunasi tanlangan oyda tugagan, ya'ni hozirgacha uzaytirmagan o'quvchilar */
  lapsed: number;
  /** Hozirgi holat (oyga bog'liq emas): qabul qilinganlar, faol obunalilar, to'lamaganlar, tugayotganlar.
   * T-398: free: guruhdagi to'lov qilmaydigan (bepul) o'quvchilar, accepted ichiga kirmaydi */
  now: { accepted: number; paying: number; unpaid: number; expiring: number; free: number };
  /** T-290: faol guruhlar bo'yicha: qabul qilingan a'zolar, hozir to'laganlar, to'lamaganlar, oy tushumi */
  groups: PaymentGroupRow[];
}

export interface PaymentGroupRow {
  id: string;
  name: string;
  members: number;
  paying: number;
  unpaid: number;
  incomeUzs: number;
}

export const PAYMENT_STATS_MONTHS = 6;
