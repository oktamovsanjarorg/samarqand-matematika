import type { PrismaService } from "../prisma/prisma.service";
import type { PastMatch } from "./offline-match";

/** T-422: oldingi testlardagi "fayldagi ism → o'quvchi" juftlari (ustoz tanlagani ham, o'zi moslangani ham) */
export async function pastMatches(prisma: PrismaService): Promise<PastMatch[]> {
  const rows = await prisma.offlineResult.findMany({
    where: { userId: { not: null } },
    distinct: ["name", "userId"],
    select: { name: true, userId: true },
  });
  return rows.flatMap((r) => (r.userId ? [{ name: r.name, userId: r.userId }] : []));
}
