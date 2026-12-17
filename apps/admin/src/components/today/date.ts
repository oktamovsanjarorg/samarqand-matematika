const MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];
const DAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** T-274, R-06: Toshkent vaqti bo'yicha "Payshanba, 17-dekabr" */
export function todayLabel(now = new Date()): string {
  const t = new Date(now.getTime() + 5 * 3600_000);
  return `${upper(DAYS[t.getUTCDay()] ?? "")}, ${t.getUTCDate()}-${MONTHS[t.getUTCMonth()]}`;
}

/** "2026-12" → "Dekabr" */
export const monthName = (month: string) => upper(MONTHS[Number(month.slice(5, 7)) - 1] ?? "");
