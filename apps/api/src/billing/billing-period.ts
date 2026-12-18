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

/**
 * Kalendar oy: faol obuna bo'lsa uning oyiga `months` qo'shib, shu oyning N-sanasi; bo'lmasa hozirdan keyingi
 * birinchi N-sana (joriy davrni yopadi). Masalan N=10: 15-dekabrda to'lasa 10-yanvargacha, 5-dekabrda 10-dekabrgacha.
 */
function calendarEnd(now: Date, activeEnd: Date | null, day: number, months: number): Date {
  if (activeEnd && activeEnd > now) {
    const { y, m } = local(activeEnd);
    const end = dayStart(y, m + months, day);
    return end > activeEnd ? end : dayStart(y, m + months + 1, day);
  }
  const { y, m } = local(now);
  const first = dayStart(y, m, day);
  return dayStart(y, m + (first > now ? 0 : 1) + months - 1, day);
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
