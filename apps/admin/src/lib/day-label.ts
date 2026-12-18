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
const DAYS = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];

/** "YYYY-MM-DD" ± kun */
export const shiftDay = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** "2026-12-17" → "17.12.2026" */
export const human = (date: string) => date.split("-").reverse().join(".");

/** R-07: kun tanlagichdagi nom: "Bugun, 17-dekabr", "Kecha, 16-dekabr", "Dushanba, 14-dekabr" */
export function dayLabel(date: string, today: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const name = date === today ? "Bugun" : date === shiftDay(today, -1) ? "Kecha" : DAYS[d.getUTCDay()];
  return `${name}, ${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}`;
}

/** Oy ± n: "2026-12" → "2027-01" */
export function shiftMonth(month: string, n: number): string {
  const [y = 0, m = 1] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
