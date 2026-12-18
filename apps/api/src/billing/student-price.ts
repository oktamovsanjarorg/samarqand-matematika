import type { Prisma } from "@samarqand/db";
import { discountedPrice, discountOf } from "@samarqand/shared";

/** T-398: o'quvchi oylik narxini hisoblash uchun kerakli maydonlar (StudentProfile) */
export const PRICE_SELECT = {
  accessMode: true,
  discountPct: true,
  discountUzs: true,
  group: { select: { priceUzs: true } },
} satisfies Prisma.StudentProfileSelect;
export type PriceFields = Prisma.StudentProfileGetPayload<{ select: typeof PRICE_SELECT }>;

/** Guruh oylik narxi o'quvchining chegirmasi bilan (BR-B12). Bepul yoki guruhda narx yo'q: null */
export function monthlyPrice(p: PriceFields | null | undefined): number | null {
  if (!p || p.accessMode === "FREE") return null;
  const price = p.group?.priceUzs;
  return price == null ? null : discountedPrice(price, discountOf(p));
}
