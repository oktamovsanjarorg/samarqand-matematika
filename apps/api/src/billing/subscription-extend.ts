import type { Prisma } from "@samarqand/db";
import { periodFor } from "./billing-period";
import { quoteContext, ruleOf } from "./payment-quote";

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Tashkent",
});
/** Bot xabaridagi sana: 01.12.2026 (Toshkent) */
export const uzDay = (d: Date) => DATE.format(d).replace(/\//g, ".");

/**
 * To'lov bo'yicha obuna ochadi (BR-B03): faol obuna bo'lsa uning oxiridan uzayadi, kun yo'qolmaydi.
 * t1218: muddat guruhning to'lov turiga qarab (oddiy, kalendar oy yoki umumiy sana).
 * Chek tasdig'i va naqd to'lov (BR-B09) shu yerdan o'tadi. Tranzaksiya ichida chaqiriladi.
 */
export async function extendSubscription(
  tx: Prisma.TransactionClient,
  p: { userId: string; planId: string; paymentId: string; durationDays: number },
): Promise<Date> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`subscription:${p.userId}`}))`;
  const { profile, lastEnd } = await quoteContext(tx, p.userId);
  const period = periodFor(ruleOf(profile), new Date(), lastEnd, p.durationDays);
  await tx.subscription.create({
    data: { userId: p.userId, planId: p.planId, paymentId: p.paymentId, ...period },
  });
  return period.endsAt;
}
