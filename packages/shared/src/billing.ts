import type { FollowUpView } from "./debtors";
import type { StudentDiscount } from "./discount";
import type { GroupBillingMode } from "./group-billing";
import { z } from "zod";
import type { PaymentMethod, PaymentStatus } from "./billing-consts";

export * from "./billing-consts";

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

/** Onlayn (karta + chek) to'lov sozlamasi: o'chiq bo'lsa faqat naqd. Standart: yoqiq */
export const billingOptionsInput = z.object({
  online: z.boolean(),
  note: z.string().trim().max(300, "Izoh 300 belgidan oshmasin"),
});
export type BillingOptions = z.infer<typeof billingOptionsInput>;
export const DEFAULT_BILLING_OPTIONS: BillingOptions = { online: true, note: "" };

export const payerNote = z.string().trim().max(300).optional();
export const rejectPaymentBody = z.object({ reason: z.string().trim().min(3, "Sababni yozing").max(300) });

/** Naqd to'lov (BR-B09): summa berilmasa tarif narxi olinadi */
export const cashPaymentBody = z.object({
  planId: z.string().min(1, "Tarifni tanlang"),
  amountUzs: z.int().min(1000, "Summa kamida 1 000 soʻm").max(100_000_000).optional(),
  note: z.string().trim().max(300).optional(),
  /** T-420: oyna kaliti: javob yo'lda yo'qolib so'rov takrorlansa ikkinchi to'lov yozilmaydi */
  requestId: z
    .string()
    .regex(/^[0-9a-f]{32}$/)
    .optional(),
});
export type CashPaymentInput = z.infer<typeof cashPaymentBody>;

/** Naqd oynasi: hozir to'lasa qancha va qachongacha (BR-B13) */
export interface CashQuote {
  mode: GroupBillingMode;
  endsAt: string;
  amountUzs: number;
  /** To'liq davr narxi */
  fullUzs: number;
  /** Kalendar oyda to'liq bo'lmagan davr kunlari; to'liq davr: null */
  partialDays: number | null;
}

/** Guruh a'zosining obunasi (T-216): naqdni guruh sahifasidan belgilash uchun, faqat PAYMENTS huquqiga */
export interface GroupPaidRow {
  userId: string;
  paidUntil: string | null;
  /** T-398: to'lov qilmaydi (FREE): qarzdor sanalmaydi */
  free: boolean;
  /** T-398: o'quvchining oylik narxi (guruh narxi chegirma bilan); guruhda narx yo'q bo'lsa null */
  priceUzs: number | null;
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
  /** Onlayn to'lov yoqiqmi; o'chiq bo'lsa card=null */
  online: boolean;
  /** Ustozning izohi (karta ostida) */
  cardNote: string | null;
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
  /** t1218: shu oy uchun chiqarilgan yordamchilar oyligi (xarajat); sof = sumUzs - salariesUzs */
  salariesUzs: number;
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
  /** R-08: tasdiqlangan ota-ona raqami (qarzdorga qo'ng'iroq) */
  parentPhone: string | null;
  groupName: string | null;
  /** T-398: to'lov qilmaydi (FREE) va shaxsiy chegirma */
  free: boolean;
  discount: StudentDiscount | null;
  /** T-398: oylik narxi (guruh narxi chegirma bilan): naqd formada standart summa */
  priceUzs: number | null;
  /** Faol obuna tugashi; null: hozir to'lanmagan */
  paidUntil: string | null;
  /** R-08: qarz qachondan (tugagan obunaning oxiri); faol yoki hech to'lamaganda null */
  expiredAt: string | null;
  /** Oxirgi tasdiqlangan to'lov (chek yoki naqd) */
  lastPayment: { at: string; amountUzs: number; method: PaymentMethod } | null;
  /** T-361: oxirgi to'lovdan keyingi ishlar (yangisi birinchi, 5 tagacha); faol obunada bo'sh */
  followUps: FollowUpView[];
  /** Bot orqali eslatsa bo'ladi: o'zi yoki tasdiqlangan ota-onasi botda */
  reachable: boolean;
}

/** Oy oxirigacha kutilayotgan tushum (T-364, BR-B11): taxmin, va'da emas */
export interface IncomeForecast {
  /** Shu oy faol o'quvchilardan tushgani (BR-S13) */
  receivedUzs: number;
  /** Shu oy guruhda bo'lmaganlardan (guruhdan chiqqan, arxiv guruh) tushgani: kutilganga kirmaydi */
  outsideUzs: number;
  /** Hozir to'lamaganlar */
  unpaid: { count: number; sumUzs: number };
  /** Faol obunasi shu oy oxirigacha tugaydiganlar */
  due: { count: number; sumUzs: number };
  /** Summasi noma'lum (guruh narxi ham, oldingi to'lovi ham yo'q): yig'indiga kirmagan */
  noPrice: number;
}
