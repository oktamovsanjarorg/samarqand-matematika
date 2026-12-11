import type { FollowUpView } from "./debtors";
import { z } from "zod";

/** Chek rasmi: faqat shu turlar, 5 MB gacha (BR-B02) */
export const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

export const PAYMENT_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** CARD: kartaga o'tkazib chek yuborilgan (BR-B01), CASH: ustoz naqd olib qayd etgan (BR-B09) */
export const PAYMENT_METHODS = ["CARD", "CASH"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** 150000 → "150 000" */
export const formatSum = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

export const planInput = z.object({
  name: z.string().trim().min(2, "Nom kamida 2 belgi").max(80),
  priceUzs: z.int().min(1000, "Narx kamida 1 000 soʻm").max(100_000_000),
  durationDays: z.int().min(1).max(366),
  description: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
});
export type PlanInput = z.infer<typeof planInput>;

/** Karta raqami bo'sh joylarsiz 16 xona. Bazada turadi, repoda emas */
export const cardInput = z.object({
  number: z
    .string()
    .transform((s) => s.replace(/\s+/g, ""))
    .pipe(z.string().regex(/^\d{16}$/, "Karta raqami 16 ta raqam")),
  holder: z.string().trim().min(2, "Karta egasining ismi kerak").max(80),
});
export type BillingCard = z.infer<typeof cardInput>;

export const payerNote = z.string().trim().max(300).optional();
export const rejectPaymentBody = z.object({ reason: z.string().trim().min(3, "Sababni yozing").max(300) });

/** Naqd to'lov (BR-B09): summa berilmasa tarif narxi olinadi */
export const cashPaymentBody = z.object({
  planId: z.string().min(1, "Tarifni tanlang"),
  amountUzs: z.int().min(1000, "Summa kamida 1 000 soʻm").max(100_000_000).optional(),
  note: z.string().trim().max(300).optional(),
});
export type CashPaymentInput = z.infer<typeof cashPaymentBody>;

/** Guruh a'zosining obunasi (T-216): naqdni guruh sahifasidan belgilash uchun, faqat PAYMENTS huquqiga */
export interface GroupPaidRow {
  userId: string;
  paidUntil: string | null;
}

export interface PlanView {
  id: string;
  name: string;
  priceUzs: number;
  durationDays: number;
  description: string | null;
}

export interface AdminPlan extends PlanView {
  isActive: boolean;
  /** Hozir shu tarifda faol obunalar */
  activeCount: number;
}

export interface MyPayment {
  id: string;
  planName: string;
  amountUzs: number;
  status: PaymentStatus;
  method: PaymentMethod;
  reviewNote: string | null;
  createdAt: string;
  /** Chekni ota-ona yuborgan (T-120) */
  byParent: boolean;
}

/** O'quvchining "To'lov" sahifasi */
export interface BillingView {
  plans: PlanView[];
  card: BillingCard | null;
  subscription: { endsAt: string } | null;
  payments: MyPayment[];
}

export interface AdminPayment extends MyPayment {
  student: { id: string; name: string; username: string | null; phone: string | null };
  payerNote: string | null;
  /** O'quvchining hozirgi obunasi tugash vaqti */
  activeUntil: string | null;
  /** Chekni yuborgan ota-ona ismi (T-120); null: o'quvchining o'zi */
  submittedBy: string | null;
  /** Naqd to'lovni qayd etgan xodim (BR-B09); chekda null */
  recordedBy: string | null;
  /** Kutilayotgan chek tasdiqlansa obuna shu vaqtgacha bo'ladi (T-128); tekshirilgan chekda null */
  extendsTo: string | null;
  /** Aynan shu rasm avval yuborilgan bo'lsa, eng birinchisi (T-124) */
  duplicateOf: { student: string; createdAt: string } | null;
}

/** Oylik tushum (T-109): "YYYY-MM", Toshkent vaqti bo'yicha tasdiqlangan to'lovlar */
export const incomeMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Oy YYYY-MM koʻrinishida");

export interface IncomeMonth {
  month: string;
  count: number;
  sumUzs: number;
  /** Shundan naqd (BR-B09) */
  cash: { count: number; sumUzs: number };
  byPlan: { name: string; count: number; sumUzs: number }[];
  /** Excel uchun: tasdiqlangan to'lovlar, eski birinchi */
  rows: { student: string; plan: string; amountUzs: number; method: PaymentMethod; approvedAt: string }[];
}

/** To'lovlar sahifasidagi o'quvchilar (T-220): qabul qilinganlar, obuna holati bo'yicha */
export const PAYMENT_STUDENT_FILTERS = ["all", "unpaid", "expiring", "paid"] as const;
export type PaymentStudentFilter = (typeof PAYMENT_STUDENT_FILTERS)[number];

export interface PaymentStudentRow {
  id: string;
  name: string;
  phone: string | null;
  groupName: string | null;
  /** Faol obuna tugashi; null: hozir to'lanmagan */
  paidUntil: string | null;
  /** Oxirgi tasdiqlangan to'lov (chek yoki naqd) */
  lastPayment: { at: string; amountUzs: number; method: PaymentMethod } | null;
  /** T-361: oxirgi to'lovdan keyingi ishlar (yangisi birinchi, 5 tagacha); faol obunada bo'sh */
  followUps: FollowUpView[];
  /** Bot orqali eslatsa bo'ladi: o'zi yoki tasdiqlangan ota-onasi botda */
  reachable: boolean;
}

/** Oy oxirigacha kutilayotgan tushum (T-364, BR-B11): taxmin, va'da emas */
export interface IncomeForecast {
  /** Shu oy tushgani */
  receivedUzs: number;
  /** Hozir to'lamaganlar */
  unpaid: { count: number; sumUzs: number };
  /** Faol obunasi shu oy oxirigacha tugaydiganlar */
  due: { count: number; sumUzs: number };
  /** Summasi noma'lum (guruh narxi ham, oldingi to'lovi ham yo'q): yig'indiga kirmagan */
  noPrice: number;
}
