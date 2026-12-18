import { parseSchedule, type TodayLesson } from "@samarqand/shared";
import { tashkentDate, tashkentDayStart } from "../common/time";
import type { PrismaService } from "../prisma/prisma.service";
import { markedTodayCounts } from "./marked-today";
import { GROUP_MEMBERS } from "../common/student-where";

const hhmm = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export type Lesson = TodayLesson & { minutes: number | null };

/**
 * T-270: bugun (Toshkent) jadvali bo'yicha darsi bor faol guruhlar. Jadval tushunilmasa guruh tushib
 * qoladi (formadagi izoh buni aytadi, T-269). Vaqt bo'yicha, vaqtsizlari oxirida
 */
export async function lessonsToday(prisma: PrismaService, now = new Date()): Promise<Lesson[]> {
  const weekday = tashkentDate(now).getUTCDay();
  const [groups, marked] = await Promise.all([
    prisma.group.findMany({
      where: { isActive: true, schedule: { not: null } },
      select: {
        id: true,
        name: true,
        schedule: true,
        _count: { select: { students: { where: GROUP_MEMBERS } } },
      },
    }),
    markedTodayCounts(prisma, { now }),
  ]);
  return groups
    .map((g) => ({ g, s: parseSchedule(g.schedule) }))
    .filter(({ s }) => s.days?.includes(weekday))
    .map(({ g, s }) => ({
      groupId: g.id,
      name: g.name,
      time: s.minutes === null ? null : hhmm(s.minutes),
      minutes: s.minutes,
      members: g._count.students,
      marked: Math.min(marked.get(g.id) ?? 0, g._count.students),
    }))
    .sort((a, b) => (a.minutes ?? 1e4) - (b.minutes ?? 1e4) || a.name.localeCompare(b.name));
}

/** Toshkent kuni boshidan o'tgan daqiqalar */
export const minutesNow = (now: Date) =>
  Math.floor((now.getTime() - tashkentDayStart(now).getTime()) / 60_000);
