import type { Prisma } from "@samarqand/db";
import { periodFor, ROLLING_RULE } from "./billing-period";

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
  const last = await tx.subscription.findFirst({
    where: { userId: p.userId },
    orderBy: { endsAt: "desc" },
    select: { endsAt: true },
  });
  const profile = await tx.studentProfile.findUnique({
    where: { userId: p.userId },
    select: { group: { select: { billingMode: true, billingDay: true, termEndsAt: true } } },
  });
  const g = profile?.group;
  const rule = g ? { mode: g.billingMode, billingDay: g.billingDay, termEndsAt: g.termEndsAt } : ROLLING_RULE;
  const period = periodFor(rule, new Date(), last?.endsAt ?? null, p.durationDays);
  await tx.subscription.create({
    data: { userId: p.userId, planId: p.planId, paymentId: p.paymentId, ...period },
  });
  return period.endsAt;
}
