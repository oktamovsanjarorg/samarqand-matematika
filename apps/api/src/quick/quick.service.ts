import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma, QuickAttempt, QuickTest } from "@samarqand/db";
import {
  QUICK_MAX_QUESTIONS,
  type QuickAttemptView,
  type RoleName,
  type StudentQuickRow,
} from "@samarqand/shared";
import { PrismaService } from "../prisma/prisma.service";
import { MediaStore } from "../storage/media-store";
import { QuickAudience } from "./quick-audience";
import { QuickRegrade } from "./quick-regrade";
import { asAnswers, asSections, deadlineOf, iso, windowOf } from "./quick-views";

/** Muddat tugagach javob yozish uchun kichik zaxira (tarmoq kechikishi) */
const GRACE_MS = 15_000;

/** O'quvchi tez testni topshiradi (T-338). Kalit kliyentga ketmaydi, vaqt server bo'yicha (BR-QT01, BR-QT02) */
@Injectable()
export class QuickService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaStore,
    private readonly audience: QuickAudience,
    private readonly regrade: QuickRegrade,
  ) {}

  async list(userId: string, role: RoleName): Promise<StudentQuickRow[]> {
    const tests = await this.prisma.quickTest.findMany({
      where: { publishedAt: { not: null } },
      orderBy: { publishedAt: "desc" },
      include: { attempts: { where: { userId } } },
    });
    const now = new Date();
    const out: StudentQuickRow[] = [];
    for (const t of tests) {
      if (!(await this.audience.canSee(userId, role, t.groupIds))) continue;
      const a = t.attempts[0];
      out.push({
        id: t.id,
        title: t.title,
        questionCount: t.questionCount,
        durationMin: t.durationMin,
        window: windowOf(t, now),
        opensAt: iso(t.opensAt),
        closesAt: iso(t.closesAt),
        attempt: a ? { id: a.id, submitted: !!a.submittedAt, score: a.score, maxScore: a.maxScore } : null,
      });
    }
    return out;
  }

  private async test(userId: string, role: RoleName, id: string): Promise<QuickTest> {
    const t = await this.prisma.quickTest.findUnique({ where: { id } });
    if (!t?.publishedAt) throw new NotFoundException("Test topilmadi");
    await this.audience.assertSee(userId, role, t.groupIds);
    return t;
  }

  private view(t: QuickTest, a: QuickAttempt): QuickAttemptView {
    return {
      id: a.id,
      testId: t.id,
      title: t.title,
      questionCount: t.questionCount,
      sections: asSections(t.sections),
      pageCount: t.pages.length,
      answers: asAnswers(a.answers),
      startedAt: a.startedAt.toISOString(),
      deadlineAt: iso(a.deadlineAt),
      serverNow: new Date().toISOString(),
      submitted: !!a.submittedAt,
    };
  }

  /** Boshlash yoki davom ettirish: bitta urinish */
  async start(userId: string, role: RoleName, id: string): Promise<QuickAttemptView> {
    const t = await this.test(userId, role, id);
    const existing = await this.prisma.quickAttempt.findUnique({
      where: { testId_userId: { testId: id, userId } },
    });
    if (existing) return this.view(t, existing);
    const now = new Date();
    const w = windowOf(t, now);
    if (w === "upcoming") throw new ConflictException("Test hali ochilmagan");
    if (w === "closed") throw new ConflictException("Test yopilgan");
    const a = await this.prisma.quickAttempt.create({
      data: { testId: id, userId, startedAt: now, deadlineAt: deadlineOf(now, t.durationMin, t.closesAt) },
    });
    return this.view(t, a);
  }

  private async own(userId: string, attemptId: string) {
    const a = await this.prisma.quickAttempt.findFirst({
      where: { id: attemptId, userId },
      include: { test: true },
    });
    if (!a) throw new NotFoundException("Urinish topilmadi");
    return a;
  }

  async get(userId: string, attemptId: string): Promise<QuickAttemptView> {
    const a = await this.own(userId, attemptId);
    await this.closeIfExpired(a);
    return this.view(a.test, await this.prisma.quickAttempt.findUniqueOrThrow({ where: { id: a.id } }));
  }

  /** Muddati o'tgan urinish o'zi topshiriladi (yozilgan javoblar bilan) */
  private async closeIfExpired(a: QuickAttempt): Promise<boolean> {
    if (a.submittedAt || !a.deadlineAt || Date.now() < a.deadlineAt.getTime() + GRACE_MS) return false;
    await this.regrade.attempt(a.id, a.deadlineAt);
    return true;
  }

  async save(userId: string, attemptId: string, q: number, value: string | null): Promise<void> {
    const a = await this.own(userId, attemptId);
    if (!Number.isInteger(q) || q < 1 || q > Math.min(a.test.questionCount, QUICK_MAX_QUESTIONS))
      throw new NotFoundException("Savol topilmadi");
    if (a.submittedAt || (await this.closeIfExpired(a)))
      throw new ConflictException("Test topshirilgan, javob oʻzgarmaydi");
    const key = String(q);
    const rest = Object.entries(asAnswers(a.answers)).filter(([k]) => k !== key);
    const answers = Object.fromEntries(value ? [...rest, [key, value]] : rest);
    await this.prisma.quickAttempt.update({
      where: { id: a.id },
      data: { answers: answers as Prisma.InputJsonValue },
    });
  }

  async submit(userId: string, attemptId: string): Promise<{ id: string }> {
    const a = await this.own(userId, attemptId);
    if (!a.submittedAt && !(await this.closeIfExpired(a))) await this.regrade.attempt(a.id, new Date());
    return { id: a.id };
  }

  async page(userId: string, role: RoleName, id: string, n: number) {
    const t = await this.test(userId, role, id);
    const path = t.pages[n - 1];
    if (!path) throw new NotFoundException("Sahifa topilmadi");
    // Ochilmagan testning sahifalari oldindan ko'rinmaydi
    if (windowOf(t, new Date()) === "upcoming") throw new ConflictException("Test hali ochilmagan");
    return this.media.read(path);
  }
}
