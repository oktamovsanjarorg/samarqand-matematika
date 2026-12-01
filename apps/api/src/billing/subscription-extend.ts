import type { Prisma } from "@samarqand/db";
import { nextPeriod } from "./period";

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
  const period = nextPeriod(new Date(), last?.endsAt ?? null, p.durationDays);
  await tx.subscription.create({
    data: { userId: p.userId, planId: p.planId, paymentId: p.paymentId, ...period },
  });
  return period.endsAt;
}
