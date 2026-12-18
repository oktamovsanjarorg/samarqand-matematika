import { monthName } from "../../lib/today";
import { resultDay, type ResultItem } from "./results";

export interface MonthScore {
  /** "2026-12" */
  month: string;
  percent: number;
}

const SHOWN = 4;

/** Oylar bo'yicha o'rtacha foiz, eskisidan yangisiga. Foizsiz natija (mock, ochilmagan) hisobga kirmaydi */
export function monthly(items: ResultItem[]): MonthScore[] {
  const byMonth = new Map<string, number[]>();
  for (const r of items) {
    if (r.percent === null || !r.at) continue;
    const month = resultDay(r.at).slice(0, 7);
    byMonth.set(month, [...(byMonth.get(month) ?? []), r.percent]);
  }
  return [...byMonth]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-SHOWN)
    .map(([month, list]) => ({ month, percent: Math.round(list.reduce((s, p) => s + p, 0) / list.length) }));
}

/** Oxirgi oy haqida bitta gap: oldingisiga nisbatan */
export function growthText(months: MonthScore[]): { text: string; diff: string | null } {
  const last = months.at(-1);
  if (!last) return { text: "", diff: null };
  const name = monthName(`${last.month}-01`);
  const prev = months.at(-2);
  if (!prev) return { text: `${name}da oʻrtacha natijangiz ${last.percent}%.`, diff: null };
  const before = monthName(`${prev.month}-01`).toLowerCase();
  const d = last.percent - prev.percent;
  if (!d) return { text: `${name}da oʻrtacha natijangiz ${before}dagidek: ${last.percent}%.`, diff: null };
  return {
    text: `${name}da oʻrtacha natijangiz ${before}dan `,
    diff: `${Math.abs(d)}% ${d > 0 ? "yuqori" : "past"}`,
  };
}
