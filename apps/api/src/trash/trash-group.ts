import type { Prisma } from "@samarqand/db";

type Tx = Prisma.TransactionClient;

/** Guruh axlat qutisida (T-261): a'zolar, ularning qo'shilgan vaqti, davomat va offline testlar */
export interface GroupTrash {
  group: Prisma.GroupUncheckedCreateInput;
  members: { id: string; groupJoinedAt: string | null }[];
  attendance: Prisma.AttendanceCreateManyInput[];
  offlineTestIds: string[];
}

export async function groupSnapshot(tx: Tx, id: string): Promise<GroupTrash | null> {
  const g = await tx.group.findUnique({
    where: { id },
    include: {
      students: { select: { id: true, groupJoinedAt: true } },
      attendance: true,
      offlineTests: { select: { id: true } },
    },
  });
  if (!g) return null;
  const { students, attendance, offlineTests, ...group } = g;
  return {
    group,
    members: students.map((s) => ({ id: s.id, groupJoinedAt: s.groupJoinedAt?.toISOString() ?? null })),
    attendance,
    offlineTestIds: offlineTests.map((t) => t.id),
  };
}

/**
 * Guruhni tiklash (T-261). Shu orada boshqa guruhga o'tgan o'quvchi o'sha yerda qoladi (ko'chirilmaydi),
 * butunlay o'chgan o'quvchining davomati tiklanmaydi. Qo'shilgan vaqt (BR-G02) eski qiymatiga qaytadi.
 */
export async function restoreGroup(tx: Tx, data: GroupTrash): Promise<void> {
  const groupId = data.group.id as string;
  await tx.group.create({ data: data.group });
  const free = await tx.studentProfile.findMany({
    where: { id: { in: data.members.map((m) => m.id) }, groupId: null, archivedAt: null },
    select: { id: true },
  });
  const back = new Set(free.map((p) => p.id));
  for (const m of data.members.filter((x) => back.has(x.id))) {
    await tx.studentProfile.update({ where: { id: m.id }, data: { groupId } });
    await tx.studentProfile.update({ where: { id: m.id }, data: { groupJoinedAt: m.groupJoinedAt } });
  }
  const userIds = [...new Set(data.attendance.flatMap((a) => [a.userId, a.markedById ?? ""]))];
  const alive = new Set(
    (await tx.user.findMany({ where: { id: { in: userIds } }, select: { id: true } })).map((u) => u.id),
  );
  await tx.attendance.createMany({
    data: data.attendance
      .filter((a) => alive.has(a.userId))
      .map((a) => ({ ...a, markedById: a.markedById && alive.has(a.markedById) ? a.markedById : null })),
    skipDuplicates: true,
  });
  await tx.offlineTest.updateMany({
    where: { id: { in: data.offlineTestIds }, groupId: null },
    data: { groupId },
  });
}
