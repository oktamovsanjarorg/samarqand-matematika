import type { Prisma } from "@samarqand/db";
import { parseSearch, type OfflineFindRow } from "@samarqand/shared";
import type { PrismaService } from "../prisma/prisma.service";
import { like, wordWhere } from "../students/admin-students.service";
import { day } from "./offline-views";

const LIMIT = 50;

/** Fayldagi ism yoki moslangan o'quvchi: har so'z ikkalasidan birida (T-246 qoidasi) */
function findWhere(q: string): Prisma.OfflineResultWhereInput | null {
  const query = parseSearch(q);
  if (!query) return null;
  if (query.kind === "phone") {
    if (query.digits.length < 3) return null;
    return { OR: [{ phone: { contains: query.digits } }, { user: { phone: { contains: query.digits } } }] };
  }
  return {
    AND: query.words.map((variants) => ({
      OR: [...variants.map((v) => ({ name: like(v) })), { user: wordWhere(variants) }],
    })),
  };
}

/**
 * T-267: o'quvchini barcha offline testlardan qidirish (ism, Telegram ismi yoki telefon). Yangi test avval,
 * ko'pi bilan 50 ta natija. O'rin shu testdagi balldan.
 */
export async function findOffline(prisma: PrismaService, q: string): Promise<OfflineFindRow[]> {
  const where = findWhere(q);
  if (!where) return [];
  const rows = await prisma.offlineResult.findMany({
    where,
    orderBy: [{ offlineTest: { date: "desc" } }, { score: "desc" }],
    take: LIMIT,
    select: {
      id: true,
      name: true,
      score: true,
      percent: true,
      grade: true,
      userId: true,
      offlineTestId: true,
      user: { select: { firstName: true, lastName: true, student: { select: { fullName: true } } } },
      offlineTest: {
        select: { title: true, date: true, scaleMax: true, _count: { select: { results: true } } },
      },
    },
  });
  return Promise.all(
    rows.map(async (r) => ({
      resultId: r.id,
      testId: r.offlineTestId,
      title: r.offlineTest.title,
      date: day(r.offlineTest.date),
      name: r.name,
      userId: r.userId,
      userName: r.user
        ? (r.user.student?.fullName ?? [r.user.firstName, r.user.lastName].filter(Boolean).join(" "))
        : null,
      score: r.score,
      scaleMax: r.offlineTest.scaleMax,
      percent: r.percent,
      grade: r.grade,
      place:
        (await prisma.offlineResult.count({
          where: { offlineTestId: r.offlineTestId, score: { gt: r.score } },
        })) + 1,
      participants: r.offlineTest._count.results,
    })),
  );
}
