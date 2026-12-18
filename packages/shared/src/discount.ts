import { z } from "zod";

/** T-398: o'quvchining shaxsiy chegirmasi guruh oylik narxidan. Ikkalasidan faqat biri bo'ladi */
export interface StudentDiscount {
  pct: number | null;
  uzs: number | null;
}

/**
 * O'quvchining to'lov rejimi (T-398, BR-B12). free: to'lov qilmaydi (kirish rejimi FREE), chegirma tozalanadi.
 * Chegirma foiz (1..99) yoki summa; ikkalasi ham null: guruh narxi to'liq
 */
export const studentPricingBody = z
  .object({
    free: z.boolean(),
    discountPct: z.int().min(1, "Foiz 1 dan 99 gacha").max(99, "Foiz 1 dan 99 gacha").nullable(),
    discountUzs: z.int().min(1000, "Chegirma kamida 1 000 soʻm").max(100_000_000).nullable(),
  })
  .refine((v) => v.discountPct === null || v.discountUzs === null, "Foiz yoki summadan bittasini tanlang");
export type StudentPricingInput = z.infer<typeof studentPricingBody>;

/** Bazadagi ustunlardan: chegirma yo'q bo'lsa null */
export function discountOf(p: { discountPct: number | null; discountUzs: number | null } | null | undefined) {
  if (!p || (p.discountPct === null && p.discountUzs === null)) return null;
  return { pct: p.discountPct, uzs: p.discountUzs } satisfies StudentDiscount;
}

/** Chegirmali oylik narx: foiz so'mgacha yaxlitlanadi, summa narxdan oshsa 0 */
export function discountedPrice(price: number, d: StudentDiscount | null): number {
  if (!d) return price;
  if (d.pct !== null) return Math.round((price * (100 - d.pct)) / 100);
  return Math.max(0, price - (d.uzs ?? 0));
}
