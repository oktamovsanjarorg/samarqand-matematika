import { Injectable, NotFoundException } from "@nestjs/common";
import {
  questionPoints,
  sectionScores,
  type StudentOfflineDetail,
  type StudentOfflineResult,
} from "@samarqand/shared";
import type { JwtUser } from "../auth/decorators";
import { PrismaService } from "../prisma/prisma.service";
import { asRasch, asSections, day } from "./offline-views";

const RESULT = {
  id: true,
  offlineTestId: true,
  correct: true,
  percent: true,
  score: true,
  grade: true,
  offlineTest: {
    select: {
      title: true,
      date: true,
      questionCount: true,
      scaleMax: true,
    },
  },
} as const;

type Rec = {
  id: string;
  offlineTestId: string;
  correct: number;
  percent: number;
  score: number;
  grade: string | null;
  offlineTest: {
    title: string;
    date: Date;
    questionCount: number;
    scaleMax: number;
  };
};

/** T-264: faqat e'lon qilingan test natijasi ko'rinadi (BR-G04) */
const PUBLISHED = { offlineTest: { publishedAt: { not: null } } } as const;

/** Ota-ona tasdiqlangan farzandinikini; T-351: ota-ona ko'rinishidagi xodim tanlagan o'quvchinikini */
const childWhere = (v: JwtUser) =>
  v.child ? { id: v.child } : { parents: { some: { parentId: v.sub, status: "APPROVED" as const } } };

/** O'quvchi o'z offline natijalarini ko'radi (T-181); ota-ona tasdiqlangan farzandinikini */
@Injectable()
export class MyOfflineService {
  constructor(private readonly prisma: PrismaService) {}

  private async view(r: Rec): Promise<StudentOfflineResult> {
    // T-189: ikkalasi ham shu test bo'yicha indeksdan sanaladi (`_count` butun natijalar jadvalini guruhlardi)
    const [above, participants] = await Promise.all([
      this.prisma.offlineResult.count({ where: { offlineTestId: r.offlineTestId, score: { gt: r.score } } }),
      this.prisma.offlineResult.count({ where: { offlineTestId: r.offlineTestId } }),
    ]);
    const t = r.offlineTest;
    return {
      id: r.id,
      title: t.title,
      date: day(t.date),
      questionCount: t.questionCount,
      correct: r.correct,
      percent: r.percent,
      score: r.score,
      scaleMax: t.scaleMax,
      grade: r.grade,
      place: above + 1,
      participants,
    };
  }

  async list(userId: string, since?: Date): Promise<StudentOfflineResult[]> {
    const mine = await this.prisma.offlineResult.findMany({
      where: {
        userId,
        offlineTest: { ...PUBLISHED.offlineTest, ...(since ? { date: { gte: since } } : {}) },
      },
      orderBy: { offlineTest: { date: "desc" } },
      take: since ? 300 : 50,
      select: RESULT,
    });
    return Promise.all(mine.map((r) => this.view(r)));
  }

  /** O'quvchi o'ziniki, ota-ona faqat tasdiqlangan farzandiniki; boshqa holatda 404 */
  async detail(viewer: JwtUser, id: string): Promise<StudentOfflineDetail> {
    const owner =
      viewer.role === "PARENT" ? { user: { student: childWhere(viewer) } } : { userId: viewer.sub };
    const r = await this.prisma.offlineResult.findFirst({
      where: { id, ...owner, ...PUBLISHED },
      select: {
        ...RESULT,
        wrong: true,
        blank: true,
        answers: true,
        offlineTest: { select: { ...RESULT.offlineTest.select, sections: true, rasch: true } },
      },
    });
    if (!r) throw new NotFoundException("Natija topilmadi");
    const avg = await this.prisma.offlineResult.aggregate({
      where: { offlineTestId: r.offlineTestId },
      _avg: { percent: true },
    });
    const w = asRasch(r.offlineTest.rasch, r.offlineTest.questionCount).items.map((i) => i.w);
    return {
      ...(await this.view(r)),
      wrong: r.wrong,
      blank: r.blank,
      answers: r.answers,
      points: questionPoints(r.answers, r.score, w),
      sections: sectionScores(asSections(r.offlineTest.sections), r.answers, r.score, w),
      avgPercent: Math.round((avg._avg.percent ?? 0) * 10) / 10,
    };
  }
}
