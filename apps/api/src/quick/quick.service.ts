import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { QuickAttempt, QuickTest } from "@samarqand/db";
import {
  QUICK_MAX_QUESTIONS,
  type QuickAttemptView,
  type RoleName,
  type StudentQuickRow,
} from "@samarqand/shared";
import { PrismaService } from "../prisma/prisma.service";
import { MediaStore } from "../storage/media-store";
import { QuickAudience } from "./quick-audience";
import { QuickDraftService } from "./quick-draft.service";
import { QuickRegrade } from "./quick-regrade";
import {
  asAnswers,
  asBank,
  asKey,
  asSections,
  deadlineOf,
  iso,
  keyMissing,
  resultOpen,
  windowOf,
} from "./quick-views";

/** Muddat tugagach javob yozish uchun kichik zaxira (tarmoq kechikishi) */
const GRACE_MS = 15_000;
const NO_SCORE = { score: null, maxScore: null };

/** O'quvchi tez testni topshiradi (T-338). Kalit kliyentga ketmaydi, vaqt server bo'yicha (BR-QT01, BR-QT02) */
@Injectable()
export class QuickService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaStore,
    private readonly audience: QuickAudience,
    private readonly regrade: QuickRegrade,
    private readonly drafts: QuickDraftService,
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
      // T-415 (BR-QT01): ustoz natijani yopgan yoki kalit hali chala bo'lsa ro'yxatda ham ball yo'q
      const open = resultOpen(t, now) && !keyMissing(asKey(t.answerKey, t.questionCount));
      const score = a && open ? { score: a.score, maxScore: a.maxScore } : NO_SCORE;
      out.push({
        id: t.id,
        title: t.title,
        questionCount: t.questionCount,
        durationMin: t.durationMin,
        window: windowOf(t, now),
        opensAt: iso(t.opensAt),
        closesAt: iso(t.closesAt),
        attempt: a ? { id: a.id, submitted: !!a.submittedAt, ...score } : null,
      });
    }
    return out;
  }

  /** Ilova yopib ketilgan bo'lsa ham muddati o'tgan urinishlar topshiriladi (BR-QT02) */
  async closeExpired(now: Date): Promise<void> {
    const due = await this.prisma.quickAttempt.findMany({
      where: { submittedAt: null, deadlineAt: { lt: new Date(now.getTime() - GRACE_MS) } },
      select: { id: true, deadlineAt: true },
    });
    for (const a of due) await this.finish(a.id, a.deadlineAt ?? now);
  }

  private async test(userId: string, role: RoleName, id: string): Promise<QuickTest> {
    const t = await this.prisma.quickTest.findUnique({ where: { id } });
    if (!t?.publishedAt) throw new NotFoundException("Test topilmadi");
    await this.audience.assertSee(userId, role, t.groupIds);
    return t;
  }

  private async view(t: QuickTest, a: QuickAttempt): Promise<QuickAttemptView> {
    return {
      id: a.id,
      testId: t.id,
      title: t.title,
      questionCount: t.questionCount,
      sections: asSections(t.sections),
      pageCount: t.pages.length,
      bank: asBank(t.bank),
      answers: asAnswers(a.answers),
      startedAt: a.startedAt.toISOString(),
      deadlineAt: iso(a.deadlineAt),
      serverNow: new Date().toISOString(),
      submitted: !!a.submittedAt,
      draftPhotos: await this.drafts.ids(a.id),
      draftRequired: t.draftRequired,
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
    // T-415: ikki marta bosilsa ikkinchisi ham shu urinishni oladi (xato emas)
    const data = {
      testId: id,
      userId,
      startedAt: now,
      deadlineAt: deadlineOf(now, t.durationMin, t.closesAt),
    };
    await this.prisma.quickAttempt.createMany({ data: [data], skipDuplicates: true });
    const where = { testId_userId: { testId: id, userId } };
    return this.view(t, await this.prisma.quickAttempt.findUniqueOrThrow({ where }));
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
    await this.finish(a.id, a.deadlineAt);
    return true;
  }

  /**
   * Avval topshirilgan deb belgilanadi, keyin shu tranzaksiyada baholanadi: parallel javob yozuvi
   * kutib turadi va rad etiladi, ball yozilgan javoblarga mos qoladi.
   */
  private async finish(id: string, submittedAt: Date): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.quickAttempt.updateMany({
        where: { id, submittedAt: null },
        data: { submittedAt },
      });
      if (count) await this.regrade.attempt(id, tx);
    });
  }

  async save(userId: string, attemptId: string, q: number, value: string | null): Promise<void> {
    const a = await this.own(userId, attemptId);
    if (!Number.isInteger(q) || q < 1 || q > Math.min(a.test.questionCount, QUICK_MAX_QUESTIONS))
      throw new NotFoundException("Savol topilmadi");
    if (a.submittedAt || (await this.closeIfExpired(a)) || !(await this.write(a.id, String(q), value)))
      throw new ConflictException("Test topshirilgan, javob oʻzgarmaydi");
  }

  /** Bitta savol javobi bazada atomik yoziladi: parallel so'rovlar bir-birini o'chirmaydi (BR-QT02) */
  private async write(id: string, key: string, value: string | null): Promise<boolean> {
    const rows = value
      ? await this.prisma.$executeRaw`
          UPDATE "QuickAttempt" SET "answers" = "answers" || jsonb_build_object(${key}::text, ${value}::text)
          WHERE "id" = ${id} AND "submittedAt" IS NULL`
      : await this.prisma.$executeRaw`
          UPDATE "QuickAttempt" SET "answers" = "answers" - ${key}::text
          WHERE "id" = ${id} AND "submittedAt" IS NULL`;
    return rows > 0;
  }

  async submit(userId: string, attemptId: string): Promise<{ id: string }> {
    const a = await this.own(userId, attemptId);
    if (!a.submittedAt && !(await this.closeIfExpired(a))) {
      await this.assertDraft(a);
      // Zaxira soniyalarida topshirilgani "muddatdan keyin" bo'lib yozilmaydi
      await this.finish(a.id, new Date(Math.min(Date.now(), a.deadlineAt?.getTime() ?? Infinity)));
    }
    return { id: a.id };
  }

  /** Qoralama majburiy bo'lsa, kamida bitta rasm kerak (vaqt tugagan bo'lsa to'sqinlik qilinmaydi) */
  private async assertDraft(a: QuickAttempt & { test: QuickTest }): Promise<void> {
    if (!a.test.draftRequired || (a.deadlineAt && Date.now() >= a.deadlineAt.getTime())) return;
    if ((await this.drafts.ids(a.id)).length === 0)
      throw new ConflictException("Qoralamangiz rasmini yuklang: bu testda majburiy");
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
