import { z } from "zod";
import { incomeMonth } from "./billing";

/** t1218: yordamchilar (shogirdlar) oyligi. Faqat ustoz ko'radi va chiqaradi (BR-B05: pul ustozda) */
const amount = z.int().min(1000, "Summa kamida 1 000 soʻm").max(100_000_000);

/** Belgilangan oylik: null bo'lsa olib tashlanadi */
export const staffSalaryPatch = z.object({ salaryUzs: amount.nullable() });
export type StaffSalaryPatch = z.infer<typeof staffSalaryPatch>;

/** Oylik chiqarish: shu oy uchun bir marta (takrori 409) */
export const salaryPayInput = z.object({
  staffId: z.string().min(1),
  month: incomeMonth,
  amountUzs: amount,
  note: z.string().trim().max(300).optional(),
});
export type SalaryPayInput = z.infer<typeof salaryPayInput>;

export interface SalaryPaid {
  id: string;
  month: string;
  amountUzs: number;
  note: string | null;
  paidAt: string;
}

export interface SalaryRow {
  staffId: string;
  name: string;
  /** Belgilangan oylik; null: belgilanmagan */
  salaryUzs: number | null;
  /** Hozir ham yordamchimi (olib tashlangan bo'lsa ham shu oyda to'langani ko'rinadi) */
  active: boolean;
  paid: SalaryPaid | null;
}

export interface SalaryMonth {
  month: string;
  rows: SalaryRow[];
  /** Shu oyda chiqarilgan oyliklar jami */
  paidUzs: number;
  /** Hali chiqarilmagan belgilangan oyliklar jami (faol yordamchilar) */
  dueUzs: number;
}
