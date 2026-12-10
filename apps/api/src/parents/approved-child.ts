import { NotFoundException } from "@nestjs/common";
import type { PrismaClient } from "@samarqand/db";
import type { JwtUser } from "../auth/decorators";

/** Kim ko'ryapti: ota-ona yoki uning ko'rinishidagi xodim (T-351: `child` ni AuthGuard tekshirib beradi) */
export type ParentViewer = Pick<JwtUser, "sub" | "child">;

const STUDENT = { id: true, userId: true, user: { select: { createdAt: true } } } as const;

/** BR-PA01: ota-ona faqat ustoz tasdiqlagan farzandini ko'radi, boshqa holatda 404 */
export async function approvedChild(
  prisma: Pick<PrismaClient, "studentProfile">,
  viewer: ParentViewer,
  studentId: string,
): Promise<{ userId: string; createdAt: Date }> {
  const student = await prisma.studentProfile.findFirst({
    where:
      viewer.child === studentId
        ? { id: studentId }
        : { id: studentId, parents: { some: { parentId: viewer.sub, status: "APPROVED" } } },
    select: STUDENT,
  });
  if (!student) throw new NotFoundException("Farzand topilmadi");
  return { userId: student.userId, createdAt: student.user.createdAt };
}
