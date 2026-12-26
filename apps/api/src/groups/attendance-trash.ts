import type { Attendance } from "@samarqand/db";
import { PERSON_SELECT, personName } from "../common/person";
import type { PrismaService } from "../prisma/prisma.service";

/** T-412: olib tashlangan davomat belgilari (bir guruh, bir kun) axlat qutisiga bitta yozuv bo'lib tushadi */
export async function attendanceTrash(prisma: PrismaService, actorId: string, rows: Attendance[]) {
  const first = rows[0] as Attendance;
  const day = first.date.toISOString().slice(0, 10);
  const user =
    rows.length === 1
      ? await prisma.user.findUnique({ where: { id: first.userId }, select: PERSON_SELECT })
      : null;
  return {
    actorId,
    entity: "Attendance" as const,
    entityId: first.id,
    title: `${user ? personName(user) : `${rows.length} ta belgi`} · ${day}`,
    parentId: first.groupId,
    data: { rows },
  };
}
