import type { Prisma } from "@samarqand/db";
import type { BroadcastAudience } from "@samarqand/shared";
import { PERSON_SELECT } from "../common/person";
import type { PrismaService } from "../prisma/prisma.service";

const SELECT = { id: true, telegramId: true, ...PERSON_SELECT } satisfies Prisma.UserSelect;
export type Recipient = Prisma.UserGetPayload<{ select: typeof SELECT }>;

/**
 * Qabul qilingan, bloklanmagan o'quvchilar (guruh bo'yicha) va ularning tasdiqlangan ota-onalari.
 * unlinked (T-137): faqat tasdiqlangan ota-onasi yo'q o'quvchilar (BR-A04 ulanish ulushi uchun)
 */
export async function recipientsOf(
  prisma: PrismaService,
  t: { audience: BroadcastAudience; groupId: string | null },
): Promise<Recipient[]> {
  const student: Prisma.StudentProfileWhereInput = {
    acceptedAt: { not: null },
    user: { isBlocked: false },
    ...(t.groupId ? { groupId: t.groupId } : {}),
  };
  const unlinked = t.audience === "unlinked";
  if (unlinked) student.parents = { none: { status: "APPROVED" } };
  const [students, parents] = await Promise.all([
    t.audience === "parents"
      ? []
      : prisma.user.findMany({ where: { role: "STUDENT", student }, select: SELECT }),
    t.audience === "students" || unlinked
      ? []
      : prisma.user.findMany({
          where: { role: "PARENT", isBlocked: false, children: { some: { status: "APPROVED", student } } },
          select: SELECT,
        }),
  ]);
  return [...students, ...parents];
}
