import type { PreviousResult } from "../notify/messages";
import type { PrismaService } from "../prisma/prisma.service";

/** R-12: o'quvchining shu testdan oldingi, e'lon qilingan offline natijasi (balli va o'rni) */
export async function previousResult(
  prisma: PrismaService,
  userId: string,
  before: Date,
): Promise<PreviousResult | null> {
  const r = await prisma.offlineResult.findFirst({
    where: { userId, offlineTest: { publishedAt: { not: null }, date: { lt: before } } },
    orderBy: { offlineTest: { date: "desc" } },
    select: {
      score: true,
      offlineTest: { select: { date: true, scaleMax: true, results: { select: { score: true } } } },
    },
  });
  if (!r) return null;
  const { date, scaleMax, results } = r.offlineTest;
  return { date, scaleMax, score: r.score, place: results.filter((x) => x.score > r.score).length + 1 };
}
