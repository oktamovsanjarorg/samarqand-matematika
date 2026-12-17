import { parseSchedule, type NextLesson } from "@samarqand/shared";
import { tashkentDate, tashkentDayStart } from "../common/time";

const DAY = 24 * 3600_000;
/** Dars boshlanganidan shuncha daqiqagacha "bugungi dars" hisoblanadi (BR-G03 eslatmasi bilan bir xil) */
const LESSON_MINUTES = 90;

/**
 * Jadvaldan (T-269) keyingi dars. Bugungisi belgilangan (`lastMarked` = bugun) yoki boshlanganiga
 * 90 daqiqadan oshgan bo'lsa, keyingi dars kuni olinadi.
 */
export function nextLesson(schedule: string | null, lastMarked: string | null, now: Date): NextLesson | null {
  const { days, minutes } = parseSchedule(schedule);
  if (!days) return null;
  const today = tashkentDate(now);
  const passed = (now.getTime() - tashkentDayStart(now).getTime()) / 60_000;
  const todayOver =
    lastMarked === today.toISOString().slice(0, 10) ||
    (minutes !== null && passed > minutes + LESSON_MINUTES);
  const time =
    minutes === null
      ? null
      : `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  for (let ahead = todayOver ? 1 : 0; ahead <= 7; ahead++) {
    const day = new Date(today.getTime() + ahead * DAY);
    if (days.includes(day.getUTCDay())) return { date: day.toISOString().slice(0, 10), time };
  }
  return null;
}
