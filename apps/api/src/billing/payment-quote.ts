import type { Prisma } from "@samarqand/db";
import { periodFor, periodShare, ROLLING_RULE, shareAmount, type BillingRule } from "./billing-period";
import { monthlyPrice, PRICE_SELECT } from "./student-price";

/** Obuna davri va narxi uchun kerakli profil maydonlari */
export const QUOTE_SELECT = {
  ...PRICE_SELECT,
  groupJoinedAt: true,
  group: { select: { priceUzs: true, billingMode: true, billingDay: true, termEndsAt: true } },
} satisfies Prisma.StudentProfileSelect;
export type QuoteProfile = Prisma.StudentProfileGetPayload<{ select: typeof QUOTE_SELECT }>;

/** Guruhning to'lov turi; guruhsiz o'quvchi oddiy davr bo'yicha */
export const ruleOf = (p: Pick<QuoteProfile, "group"> | null | undefined): BillingRule =>
  p?.group
    ? { mode: p.group.billingMode, billingDay: p.group.billingDay, termEndsAt: p.group.termEndsAt }
    : ROLLING_RULE;

interface QuoteInput {
  profile: QuoteProfile | null;
  /** Eng oxirgi obuna tugashi (o'tgan bo'lsa ham) */
  lastEnd: Date | null;
  plan: { priceUzs: number; durationDays: number };
  now: Date;
}

/**
 * Hozir to'lasa: qancha va qachongacha (BR-B03, BR-B13). Tasdiqlashdagi muddat bilan bir xil hisob.
 * Narx: guruh narxi chegirma bilan, bo'lmasa tarif narxi; to'liq bo'lmagan davrda qolgan kunlar puli.
 */
export function quoteOf({ profile, lastEnd, plan, now }: QuoteInput) {
  const rule = ruleOf(profile);
  const share = periodShare(rule, now, lastEnd, profile?.groupJoinedAt ?? null);
  const fullUzs = monthlyPrice(profile) ?? plan.priceUzs;
  return {
    mode: rule.mode,
    endsAt: periodFor(rule, now, lastEnd, plan.durationDays).endsAt,
    amountUzs: shareAmount(fullUzs, share, plan.durationDays),
    fullUzs,
    partialDays: share?.days ?? null,
  };
}

/** O'quvchining hisob uchun ma'lumoti: profil va eng oxirgi obuna */
export async function quoteContext(tx: Prisma.TransactionClient, userId: string) {
  const [profile, last] = await Promise.all([
    tx.studentProfile.findUnique({ where: { userId }, select: QUOTE_SELECT }),
    tx.subscription.findFirst({
      where: { userId },
      orderBy: { endsAt: "desc" },
      select: { endsAt: true },
    }),
  ]);
  return { profile, lastEnd: last?.endsAt ?? null };
}
