import { Injectable } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import { PrismaService } from "../prisma/prisma.service";
import { gradeQuick } from "./quick-grade";
import { asAnswers, asKey, asSections } from "./quick-views";

/** Urinishni baholash va kalit/bo'lim o'zgarganda hammasini qayta baholash (BR-QT03) */
@Injectable()
export class QuickRegrade {
  constructor(private readonly prisma: PrismaService) {}

  async attempt(attemptId: string, submittedAt?: Date): Promise<void> {
    const a = await this.prisma.quickAttempt.findUniqueOrThrow({
      where: { id: attemptId },
      include: {
        test: { select: { sections: true, answerKey: true, questionCount: true, keyVersion: true } },
      },
    });
    const g = gradeQuick(
      asSections(a.test.sections),
      asKey(a.test.answerKey, a.test.questionCount),
      asAnswers(a.answers),
    );
    await this.prisma.quickAttempt.update({
      where: { id: attemptId },
      data: {
        ...(submittedAt ? { submittedAt } : {}),
        score: g.score,
        maxScore: g.maxScore,
        correct: g.correct,
        wrong: g.wrong,
        blank: g.blank,
        states: g.states as unknown as Prisma.InputJsonValue,
        keyVersion: a.test.keyVersion,
      },
    });
  }

  async test(testId: string): Promise<number> {
    const rows = await this.prisma.quickAttempt.findMany({
      where: { testId, submittedAt: { not: null } },
      select: { id: true },
    });
    for (const r of rows) await this.attempt(r.id);
    return rows.length;
  }
}
