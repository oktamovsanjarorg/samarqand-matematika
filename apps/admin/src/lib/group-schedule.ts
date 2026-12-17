import { parseSchedule, WEEKDAY_NAMES } from "@samarqand/shared";
import { tashkentToday } from "./groups";

/** Hafta dushanbadan: chiplardagi tartib (0 = yakshanba oxirida) */
export const WEEK = [1, 2, 3, 4, 5, 6, 0] as const;
export const DAY_SHORT: Record<number, string> = {
  1: "Du",
  2: "Se",
  3: "Ch",
  4: "Pa",
  5: "Ju",
  6: "Sh",
  0: "Ya",
};

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const weekOrder = (days: number[]) => WEEK.filter((d) => days.includes(d));

/** "HH:MM" yoki daqiqa → "16:00" */
export const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/**
 * R-07 (panel-03): jadval kunlar tanlovidan yasaladi, erkin matn emas. Natija `parseSchedule` ga
 * aynan qaytadi: "Seshanba, Payshanba, Shanba 16:00". Kun tanlanmasa null
 */
export function buildSchedule(days: number[], time: string): string | null {
  if (!days.length) return null;
  const names = weekOrder(days).map((d) => upper(WEEKDAY_NAMES[d] ?? ""));
  const t = /^\d{1,2}:\d{2}$/.test(time.trim()) ? ` ${time.trim()}` : "";
  return `${names.join(", ")}${t}`;
}

/** Formaning boshlang'ich qiymati: saqlangan jadvaldan kunlar va vaqt */
export function scheduleParts(schedule: string | null): { days: number[]; time: string } {
  const { days, minutes } = parseSchedule(schedule);
  return { days: days ?? [], time: minutes === null ? "" : hhmm(minutes) };
}

/** Toshkent bo'yicha haftaning kuni (0 = yakshanba) */
export const tashkentWeekday = (today = tashkentToday()) => new Date(`${today}T00:00:00Z`).getUTCDay();

/** Sarlavha uchun: "Seshanba, payshanba, shanba 16:00"; tushunilmasa yozilganicha */
export function scheduleText(schedule: string | null): string {
  if (!schedule?.trim()) return "Jadval yozilmagan";
  const { days, minutes } = parseSchedule(schedule);
  if (!days) return schedule;
  const names =
    days.length === 7
      ? "Har kuni"
      : upper(
          weekOrder(days)
            .map((d) => WEEKDAY_NAMES[d])
            .join(", "),
        );
  return minutes === null ? names : `${names} ${hhmm(minutes)}`;
}

/** Keyingi dars: "bugun 16:00", "ertaga 14:00", "shanba 18:00"; kunlari tushunilmasa null */
export function nextLesson(schedule: string | null, weekday = tashkentWeekday()): string | null {
  const { days, minutes } = parseSchedule(schedule);
  if (!days) return null;
  const ahead = Math.min(...days.map((d) => (d - weekday + 7) % 7));
  const day = ahead === 0 ? "bugun" : ahead === 1 ? "ertaga" : WEEKDAY_NAMES[(weekday + ahead) % 7];
  return minutes === null ? `${day}` : `${day} ${hhmm(minutes)}`;
}

/** Bugun jadval bo'yicha dars bormi */
export const lessonToday = (schedule: string | null, weekday = tashkentWeekday()) =>
  parseSchedule(schedule).days?.includes(weekday) ?? false;
