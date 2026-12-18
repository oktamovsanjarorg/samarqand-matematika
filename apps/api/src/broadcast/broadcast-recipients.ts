import type { Prisma } from "@samarqand/db";
import { targetGroups, type BroadcastAudience } from "@samarqand/shared";
import { ACTIVE_STUDENT } from "../common/active-student";
import { PERSON_SELECT } from "../common/person";
import type { PrismaService } from "../prisma/prisma.service";

const SELECT = { id: true, telegramId: true, ...PERSON_SELECT } satisfies Prisma.UserSelect;
export type Recipient = Prisma.UserGetPayload<{ select: typeof SELECT }>;

/** O'quvchi sharti: faol o'quvchi (BR-S13), kerak bo'lsa bitta guruhdan; unlinked (T-137): tasdiqlangan ota-onasi yo'q */
function studentWhere(t: {
  audience: BroadcastAudience;
  groupId: string | null;
  groupIds?: string[] | undefined;
}): Prisma.UserWhereInput {
  const groups = targetGroups(t);
  const extra: Prisma.StudentProfileWhereInput = {
    ...(groups.length ? { groupId: { in: groups } } : {}),
    ...(t.audience === "unlinked" ? { parents: { none: { status: "APPROVED" } } } : {}),
  };
  return { AND: [ACTIVE_STUDENT, { student: { is: extra } }] };
}

/**
 * Faol o'quvchilar (BR-S13) va ularning tasdiqlangan ota-onalari. Har kim bir marta.
 * `offBot`: ulardan botga ulanmaganlar (qo'lda kiritilgan): xabar bormaydi, "yetmadi" bo'lib saqlanadi (BR-N02)
 */
export async function audienceOf(
  prisma: PrismaService,
  t: { audience: BroadcastAudience; groupId: string | null; groupIds?: string[] | undefined },
): Promise<{ people: Recipient[]; offBot: number }> {
  const student = studentWhere(t);
  const unlinked = t.audience === "unlinked";
  const parent: Prisma.UserWhereInput = {
    role: "PARENT",
    isBlocked: false,
    children: { some: { status: "APPROVED", student: { user: student } } },
  };
  const wanted = [
    ...(t.audience === "parents" ? [] : [student]),
    ...(t.audience === "students" || unlinked ? [] : [parent]),
  ];
  const people = await prisma.user.findMany({ where: { OR: wanted }, select: SELECT });
  return { people, offBot: people.filter((p) => p.telegramId === null).length };
}
