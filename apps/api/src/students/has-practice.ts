import type { PrismaService } from "../prisma/prisma.service";

/** `all`: xodim (hamma narsani ko'radi); `full`: to'liq kirishli o'quvchi (BR-A04) */
type Viewer = { userId: string; full?: boolean; all?: boolean };

const published = { isPublished: true } as const;

/** Tez test faqat to'liq kirishli va guruhi mos o'quvchiga ko'rinadi (BR-QT05) */
async function hasQuick(prisma: PrismaService, v: Viewer): Promise<boolean> {
  const where = { publishedAt: { not: null } };
  if (v.all) return (await prisma.quickTest.count({ where })) > 0;
  if (!v.full) return false;
  const p = await prisma.studentProfile.findUnique({
    where: { userId: v.userId },
    select: { groupId: true },
  });
  const mine = [{ groupIds: { isEmpty: true } }, ...(p?.groupId ? [{ groupIds: { has: p.groupId } }] : [])];
  return (await prisma.quickTest.count({ where: { ...where, OR: mine } })) > 0;
}

/**
 * R-02: "Mashq" tabida ko'rsatadigan narsa bormi: nashr qilingan haftalik yoki mock test, o'quvchiga
 * ochiq tez test, yoki nashr qilingan kursda dars yoki mavzu testi savoli (BR-C01, /courses bilan bir xil).
 */
export async function hasPractice(prisma: PrismaService, viewer: Viewer): Promise<boolean> {
  const counts = await Promise.all([
    prisma.weeklyTest.count({ where: published }),
    prisma.mockTest.count({ where: published }),
    prisma.lesson.count({ where: { ...published, topic: { course: published } } }),
    prisma.question.count({ where: { ...published, topic: { course: published } } }),
  ]);
  return counts.some((n) => n > 0) || hasQuick(prisma, viewer);
}
