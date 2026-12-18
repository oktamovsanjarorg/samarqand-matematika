import { tashkentDate } from "../common/time";
import type { PrismaService } from "../prisma/prisma.service";

/**
 * T-253: bugun (Toshkent) har guruhda nechta hozirgi a'zo belgilangan. Guruhdan chiqib ketganlarning
 * belgisi hisobga olinmaydi: "belgilangan" = shu guruh a'zolari bo'yicha.
 */
export async function markedTodayCounts(
  prisma: PrismaService,
  opts: { now?: Date; groupId?: string } = {},
): Promise<Map<string, number>> {
  const rows = await prisma.attendance.findMany({
    where: { date: tashkentDate(opts.now ?? new Date()), ...(opts.groupId ? { groupId: opts.groupId } : {}) },
    select: { groupId: true, user: { select: { role: true, student: { select: { groupId: true } } } } },
  });
  const out = new Map<string, number>();
  for (const r of rows)
    if (r.user.role === "STUDENT" && r.user.student?.groupId === r.groupId)
      out.set(r.groupId, (out.get(r.groupId) ?? 0) + 1);
  return out;
}

/** Guruh bugun to'liq belgilangan: a'zosi bor va hammasiga belgi qo'yilgan */
export const fullyMarked = (marked: number, members: number) => members > 0 && marked >= members;
