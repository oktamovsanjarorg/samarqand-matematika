import type { GroupBillingMode } from "@samarqand/shared";
import { nextPeriod } from "./period";

const TASHKENT_OFFSET = 5 * 3600_000;

/** Guruhning to'lov sozlamasi (bazadan) */
export interface BillingRule {
  mode: GroupBillingMode;
  billingDay: number | null;
  termEndsAt: Date | null;
}

export const ROLLING_RULE: BillingRule = { mode: "ROLLING", billingDay: null, termEndsAt: null };

/** Toshkent kuni boshi (00:00) UTC'da; oy 0 dan, chegaradan oshsa keyingi yilga o'tadi */
const dayStart = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d) - TASHKENT_OFFSET);

const local = (d: Date) => {
  const t = new Date(d.getTime() + TASHKENT_OFFSET);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() };
};

/** Tarif kunidan oylar soni (30 kun = 1 oy), kamida 1 */
const monthsOf = (durationDays: number) => Math.max(1, Math.round(durationDays / 30));

/** Berilgan vaqtdan keyingi birinchi N-sana (Toshkent, 00:00) */
function nextBillingDay(after: Date, day: number): { y: number; m: number; at: Date } {
  const { y, m } = local(after);
  const at = dayStart(y, m, day);
  return at > after ? { y, m, at } : { y, m: m + 1, at: dayStart(y, m + 1, day) };
}

/**
 * Kalendar oy: to'langan muddatdan (bo'lmasa hozirdan) keyingi birinchi N-sana. Muddat N-sanada tugagan bo'lsa bu
 * to'liq oy, boshqa kunda tugagan bo'lsa qolgan kunlar (narxi ham shunga qarab, `periodShare`).
 */
function calendarEnd(now: Date, activeEnd: Date | null, day: number, months: number): Date {
  const { y, m } = nextBillingDay(activeEnd && activeEnd > now ? activeEnd : now, day);
  return dayStart(y, m + months - 1, day);
}

/** Toshkent bo'yicha kun tartib raqami: ayirmasi kalendar kunlar soni */
const dayNo = (d: Date) => Math.floor((d.getTime() + TASHKENT_OFFSET) / 86_400_000);

/** Bitta to'lov davrining qancha qismi to'lanadi */
export interface PeriodShare {
  /** To'lanadigan kunlar */
  days: number;
  /** N-sanadan N-sanagacha to'liq davr kunlari */
  cycleDays: number;
}

/**
 * Kalendar oyda to'liq bo'lmagan davr (BR-B13): oldingi muddat tugaganidan, birinchi marta to'layotgan bo'lsa guruhga
 * qo'shilganidan N-sanagacha. To'liq davr yoki boshqa to'lov turi: null.
 */
export function periodShare(
  rule: BillingRule,
  now: Date,
  lastEnd: Date | null,
  joinedAt: Date | null,
): PeriodShare | null {
  if (rule.mode !== "CALENDAR" || !rule.billingDay) return null;
  const { y, m, at } = nextBillingDay(lastEnd && lastEnd > now ? lastEnd : now, rule.billingDay);
  const cycleStart = dayStart(y, m - 1, rule.billingDay);
  const from = lastEnd ?? joinedAt;
  if (!from || from <= cycleStart) return null;
  const days = dayNo(at) - dayNo(from);
  const cycleDays = dayNo(at) - dayNo(cycleStart);
  return days < cycleDays ? { days, cycleDays } : null;
}

/** Tarif summasi to'liq bo'lmagan birinchi davr bilan, ming so'mgacha yaxlitlanadi */
export function shareAmount(fullUzs: number, share: PeriodShare | null, durationDays: number): number {
  if (!share) return fullUzs;
  const months = monthsOf(durationDays);
  const part = (share.days / share.cycleDays + months - 1) / months;
  return Math.max(1000, Math.round((fullUzs * part) / 1000) * 1000);
}

/**
 * Yangi obuna davri to'lov turiga qarab (BR-B03 kengaytmasi). TERM'da sana o'tib ketgan yoki obuna undan keyin
 * tugaydigan bo'lsa (ikki marta to'lash) oddiy davr (ROLLING) qo'llanadi: pul yo'qolmaydi
 */
export function periodFor(rule: BillingRule, now: Date, activeEnd: Date | null, durationDays: number) {
  const startsAt = activeEnd && activeEnd > now ? activeEnd : now;
  if (rule.mode === "CALENDAR" && rule.billingDay) {
    return { startsAt, endsAt: calendarEnd(now, activeEnd, rule.billingDay, monthsOf(durationDays)) };
  }
  if (rule.mode === "TERM" && rule.termEndsAt) {
    const endsAt = new Date(rule.termEndsAt.getTime() - TASHKENT_OFFSET);
    if (endsAt > startsAt) return { startsAt, endsAt };
  }
  return nextPeriod(now, activeEnd, durationDays);
}

/** Toshkent sanasi "YYYY-MM-DD" → o'sha kun boshi (UTC) */
export const tashkentDayStart = (iso: string): Date =>
  new Date(new Date(`${iso}T00:00:00Z`).getTime() - TASHKENT_OFFSET);
