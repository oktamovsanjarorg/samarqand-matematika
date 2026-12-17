import type { TodayLesson } from "@samarqand/shared";

/** Toshkent vaqti bo'yicha kun boshidan daqiqa (UTC+5, yozgi vaqt yo'q) */
export function tashkentMinutes(now = new Date()): number {
  const t = new Date(now.getTime() + 5 * 3600_000);
  return t.getUTCHours() * 60 + t.getUTCMinutes();
}

const minutesOf = (time: string | null): number | null => {
  const m = time?.match(/^(\d{1,2}):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

export const lessonDone = (l: TodayLesson) => l.members > 0 && l.marked >= l.members;

export type LessonState = "done" | "now" | "later";

/** Dars holati: davomat olingan, boshlangan (yoki vaqti yozilmagan) yoki keyinroq */
export function lessonState(l: TodayLesson, nowMin: number): LessonState {
  if (lessonDone(l)) return "done";
  const start = minutesOf(l.time);
  return start === null || start <= nowMin ? "now" : "later";
}

export type HeroPick =
  { kind: "now" | "next"; lesson: TodayLesson } | { kind: "done"; count: number; students: number } | null;

/**
 * R-06 (panel-01): Bugun sahifasining to'q ko'k bloki. Davomati olinmagan, boshlangan darslardan eng oxirgisi
 * ("Hozir dars"); bunday dars bo'lmasa eng yaqin keyingisi; hammasida davomat olingan bo'lsa kun yakuni.
 * Bugun dars bo'lmasa blok chiqmaydi
 */
export function pickHero(lessons: TodayLesson[], nowMin: number): HeroPick {
  if (!lessons.length) return null;
  const started = lessons.filter((l) => lessonState(l, nowMin) === "now");
  const current = started.at(-1);
  if (current) return { kind: "now", lesson: current };
  const next = lessons.find((l) => lessonState(l, nowMin) === "later");
  if (next) return { kind: "next", lesson: next };
  return { kind: "done", count: lessons.length, students: lessons.reduce((s, l) => s + l.members, 0) };
}
