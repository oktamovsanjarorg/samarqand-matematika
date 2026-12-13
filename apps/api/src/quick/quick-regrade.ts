import { Injectable } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import { PrismaService } from "../prisma/prisma.service";
import { gradeQuick } from "./quick-grade";
import { asAnswers, asKey, asSections } from "./quick-views";

/** Qayta baholashda natijasi o'zgargan urinish (T-341) */
export interface RegradeChange {
  userId: string;
  before: { score: number; maxScore: number };
  after: { score: number; maxScore: number };
}

/** Urinishni baholash va kalit/bo'lim o'zgarganda hammasini qayta baholash (BR-QT03) */
@Injectable()
export class QuickRegrade {
  constructor(private readonly prisma: PrismaService) {}

  async attempt(attemptId: string, submittedAt?: Date): Promise<RegradeChange["after"]> {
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
    return { score: g.score, maxScore: g.maxScore };
  }

  /** Hamma topshirilgan urinish; balli yoki maksimal balli o'zgarganlarini qaytaradi */
  async test(testId: string): Promise<RegradeChange[]> {
    const rows = await this.prisma.quickAttempt.findMany({
      where: { testId, submittedAt: { not: null } },
      select: { id: true, userId: true, score: true, maxScore: true },
    });
    const changes: RegradeChange[] = [];
    for (const r of rows) {
      const before = { score: r.score ?? 0, maxScore: r.maxScore ?? 0 };
      const after = await this.attempt(r.id);
      if (before.score !== after.score || before.maxScore !== after.maxScore)
        changes.push({ userId: r.userId, before, after });
    }
    return changes;
  }
}
