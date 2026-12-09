import { NotFoundException } from "@nestjs/common";
import type { PrismaClient } from "@samarqand/db";

/** BR-PA01: ota-ona faqat ustoz tasdiqlagan farzandini ko'radi, boshqa holatda 404 */
export async function approvedChild(
  prisma: Pick<PrismaClient, "parentLink">,
  parentId: string,
  studentId: string,
): Promise<{ userId: string; createdAt: Date }> {
  const link = await prisma.parentLink.findFirst({
    where: { parentId, studentId, status: "APPROVED" },
    select: { student: { select: { userId: true, user: { select: { createdAt: true } } } } },
  });
  if (!link) throw new NotFoundException("Farzand topilmadi");
  return { userId: link.student.userId, createdAt: link.student.user.createdAt };
}
