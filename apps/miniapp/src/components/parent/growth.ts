import type { ChildPeriod } from "@samarqand/shared";

export type GrowthUnit = "week" | "month";

const MONTHS = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentabr",
  "Oktabr",
  "Noyabr",
  "Dekabr",
];
const DAY_MS = 86_400_000;

/** Toshkent bo'yicha bugun: "YYYY-MM-DD" */
export const todayKey = (now = new Date()) =>
  new Date(now.getTime() + 5 * 3600_000).toISOString().slice(0, 10);

const addDays = (date: string, n: number) =>
  new Date(Date.parse(date) + n * DAY_MS).toISOString().slice(0, 10);

export const WEEKDAYS = ["Du", "Se", "Chor", "Pay", "Ju", "Sha", "Yak"] as const;

/** Haftaning 7 kuni, dushanbadan */
export const weekDates = (start: string) => WEEKDAYS.map((name, i) => ({ name, date: addDays(start, i) }));

/** Oy taqvimi: 1-kungacha bo'sh kataklar (null), keyin oyning hamma kuni */
export function monthCells(start: string): (string | null)[] {
  const [y = 0, m = 1] = start.split("-").map(Number);
  const before = (new Date(start).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return [...Array<null>(before).fill(null), ...Array.from({ length: days }, (_, i) => addDays(start, i))];
}

/** "2026-12-07" → "07.12" */
export const dayMonth = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}`;
const monthName = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1] ?? "";

/** "2026-12-01" → "Dekabr 2026" */
export const monthYear = (date: string) => `${monthName(date)} ${date.slice(0, 4)}`;

/** Grafik ostidagi qisqa yozuv: hafta boshi yoki oy nomining bosh harflari ("Iyun"/"Iyul" farqlanadi) */
export const shortLabel = (p: ChildPeriod, unit: GrowthUnit) => {
  if (unit === "week") return dayMonth(p.start);
  const name = monthName(p.start);
  return name.length <= 4 ? name : name.slice(0, 3);
};

const weekRange = (start: string) =>
  `${dayMonth(start)}–${dayMonth(new Date(Date.parse(start) + 6 * DAY_MS).toISOString())}`;

/** Tanlangan davr nomi: "Shu hafta (07.12–13.12)", "30.11–06.12 haftasi", "Noyabr oyi" */
export function periodTitle(p: ChildPeriod, unit: GrowthUnit, current: boolean): string {
  const range = unit === "week" ? weekRange(p.start) : monthName(p.start);
  if (current) return `${unit === "week" ? "Shu hafta" : "Shu oy"} (${range})`;
  return unit === "week" ? `${range} haftasi` : `${range} oyi`;
}

export function attendancePercent(p: ChildPeriod): number | null {
  const total = p.attendance.came + p.attendance.absent;
  return total ? Math.round((p.attendance.came / total) * 100) : null;
}

/** Oldingi natijasi bor davr bilan farq; taqqoslaydigan narsa bo'lmasa null */
export function changeOf(periods: ChildPeriod[], index: number) {
  const now = periods[index]?.averagePercent ?? null;
  if (now === null) return null;
  const before = periods
    .slice(0, index)
    .filter((p) => p.averagePercent !== null)
    .at(-1);
  if (!before || before.averagePercent === null) return null;
  return { before, was: before.averagePercent, diff: now - before.averagePercent };
}

export const hasData = (p: ChildPeriod) =>
  p.averagePercent !== null || p.tests > 0 || attendancePercent(p) !== null;
