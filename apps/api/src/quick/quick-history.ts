import type { PrismaClient } from "@samarqand/db";
import type { ChildQuickRow } from "@samarqand/shared";

/**
 * O'quvchi topshirgan tez testlar (T-350), yangisi birinchi. Natijani ustoz siyosati ochgan bo'lsagina
 * (BR-QT01: darhol yoki test yopilgach; "ko'rsatilmasin" bo'lsa ota-onaga ham chiqmaydi).
 */
export async function quickHistory(
  prisma: Pick<PrismaClient, "quickAttempt">,
  userId: string,
  opts: { now: Date; take: number; since?: Date },
): Promise<ChildQuickRow[]> {
  const rows = await prisma.quickAttempt.findMany({
    where: {
      userId,
      submittedAt: opts.since ? { gte: opts.since } : { not: null },
      score: { not: null },
      test: {
        publishedAt: { not: null },
        OR: [{ showResult: "NOW" }, { showResult: "AFTER_CLOSE", closesAt: { lte: opts.now } }],
      },
    },
    orderBy: { submittedAt: "desc" },
    take: opts.take,
    select: { id: true, submittedAt: true, score: true, maxScore: true, test: { select: { title: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    title: r.test.title,
    submittedAt: (r.submittedAt ?? opts.now).toISOString(),
    score: r.score ?? 0,
    maxScore: r.maxScore ?? 0,
  }));
}
