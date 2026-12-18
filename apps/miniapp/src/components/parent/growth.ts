import type { ChildPeriod } from "@samarqand/shared";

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

/** Toshkent bo'yicha bugun: "YYYY-MM-DD" */
export const todayKey = (now = new Date()) =>
  new Date(now.getTime() + 5 * 3600_000).toISOString().slice(0, 10);

/** "2026-12-07" → "07.12" */
export const dayMonth = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}`;
export const monthName = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1] ?? "";

/** "2026-12-01" → "Dekabr 2026" */
export const monthYear = (date: string) => `${monthName(date)} ${date.slice(0, 4)}`;

/** Grafik ostidagi qisqa yozuv: oy nomining bosh harflari ("Iyun"/"Iyul" farqlanadi) */
export const shortMonth = (date: string) => {
  const name = monthName(date);
  return name.length <= 4 ? name : name.slice(0, 3);
};

export function attendancePercent(p: ChildPeriod): number | null {
  const total = p.attendance.came + p.attendance.absent;
  return total ? Math.round((p.attendance.came / total) * 100) : null;
}

export const hasData = (p: ChildPeriod) =>
  p.averagePercent !== null || p.tests > 0 || attendancePercent(p) !== null;
