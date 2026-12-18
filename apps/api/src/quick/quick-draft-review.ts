import { Inject, Injectable } from "@nestjs/common";
import { isGuessFlag, type DraftVerdict, type QuickExpected } from "@samarqand/shared";
import { AI_PROVIDER, type AiProvider, type DraftCheckInput } from "../ai/ai-provider";
import { photoInputs } from "../ai/photos";
import { tashkentDayStart } from "../common/time";
import { ENV, type Env } from "../config/env";
import { PrismaService } from "../prisma/prisma.service";
import { MediaStore } from "../storage/media-store";
import { asAnswers, asBank, asKey } from "./quick-views";

const MAX_TRIES = 3;
const BATCH = 3;
const STALE_MS = 10 * 60_000;
/** Bitta so'rovga ketadigan rasmlar chegarasi (xarajat nazorati) */
const MAX_PAGES = 12;

const label = (k: QuickExpected | null): string | null => {
  if (!k || k.t === "void") return null;
  if (k.t === "choice") return k.v.join(" / ").toUpperCase();
  return k.t === "text" ? k.v.join(" / ") : k.v;
};

/**
 * Qoralama AI tekshiruvi navbati (T-404): topshirilgan va qoralama rasmi bor urinish navbatga tushadi,
 * rejalashtiruvchi har tickda bir nechtasini tekshiradi. Har yozuv bazada egallab olinadi, xato bo'lsa
 * 3 martagacha qayta urinadi. Kunlik chegara yechim tekshiruvi bilan umumiy (AI_DAILY_LIMIT).
 */
@Injectable()
export class QuickDraftReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaStore,
    @Inject(AI_PROVIDER) private readonly ai: AiProvider,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Topshirilgan, rasmli, hali navbatga tushmagan urinishlar */
  private async enqueue(): Promise<void> {
    const fresh = await this.prisma.quickAttempt.findMany({
      where: { submittedAt: { not: null }, draftPhotos: { some: {} }, draftReview: null },
      select: { id: true },
      orderBy: { submittedAt: "asc" },
      take: 50,
    });
    if (fresh.length)
      await this.prisma.quickDraftReview.createMany({
        data: fresh.map((a) => ({ attemptId: a.id })),
        skipDuplicates: true,
      });
  }

  /** Bugun AI'ga ketgan chaqiruvlar: yechim tekshiruvi va qoralama birga */
  private async usedToday(now: Date): Promise<number> {
    const since = { tries: { gt: 0 }, updatedAt: { gte: tashkentDayStart(now) } };
    const [a, b] = await Promise.all([
      this.prisma.aiReview.count({ where: since }),
      this.prisma.quickDraftReview.count({ where: since }),
    ]);
    return a + b;
  }

  async process(now: Date): Promise<number> {
    if (this.ai.name === "off") return 0;
    await this.enqueue();
    const take = Math.min(BATCH, this.env.AI_DAILY_LIMIT - (await this.usedToday(now)));
    if (take <= 0) return 0;
    const retry = { tries: { lt: MAX_TRIES } };
    const due = await this.prisma.quickDraftReview.findMany({
      where: {
        OR: [
          { status: "PENDING" },
          { status: "FAILED", ...retry },
          { status: "RUNNING", ...retry, updatedAt: { lt: new Date(now.getTime() - STALE_MS) } },
        ],
      },
      orderBy: { createdAt: "asc" },
      take,
    });
    let done = 0;
    for (const r of due) {
      const claimed = await this.prisma.quickDraftReview.updateMany({
        where: { attemptId: r.attemptId, status: r.status, tries: r.tries },
        data: { status: "RUNNING", tries: { increment: 1 } },
      });
      if (claimed.count && (await this.run(r.attemptId))) done++;
    }
    return done;
  }

  private async input(attemptId: string): Promise<DraftCheckInput | null> {
    const a = await this.prisma.quickAttempt.findUnique({
      where: { id: attemptId },
      include: { test: true, draftPhotos: { orderBy: { createdAt: "asc" } } },
    });
    if (!a) return null;
    const t = a.test;
    const key = asKey(t.answerKey, t.questionCount);
    const answers = asAnswers(a.answers);
    const bank = asBank(t.bank);
    const questions = Array.from({ length: t.questionCount }, (_, i) => i + 1)
      .filter((q) => answers[String(q)])
      .map((q) => ({
        q,
        text: bank[q - 1]?.text ?? null,
        correctAnswer: label(key[q - 1] ?? null),
        studentAnswer: answers[String(q)] ?? "",
      }));
    if (!questions.length) return null;
    const [pages, photos] = await Promise.all([
      photoInputs(this.media, t.pages.slice(0, MAX_PAGES)),
      photoInputs(
        this.media,
        a.draftPhotos.map((p) => p.path),
      ),
    ]);
    return { questions, pages, photos };
  }

  private async run(attemptId: string): Promise<boolean> {
    const input = await this.input(attemptId);
    const where = { attemptId };
    // Javob belgilanmagan yoki urinish yo'q: tahlil qiladigan narsa yo'q
    if (!input) {
      await this.prisma.quickDraftReview.update({ where, data: { status: "FAILED", tries: MAX_TRIES } });
      return false;
    }
    const verdict = await this.ai.checkDraft(input);
    if (!verdict) {
      await this.prisma.quickDraftReview.update({ where, data: { status: "FAILED" } });
      return false;
    }
    const cleaned = clean(verdict, input);
    await this.prisma.quickDraftReview.update({
      where,
      data: {
        status: "DONE",
        verdict: cleaned as unknown as object,
        flagged: cleaned.questions.filter(isGuessFlag).length,
        provider: this.ai.name,
        doneAt: new Date(),
      },
    });
    return true;
  }
}

/** Faqat so'ralgan savollar, har biri bir marta, savol tartibida (model adashishidan himoya) */
export function clean(v: DraftVerdict, input: DraftCheckInput): DraftVerdict {
  const asked = new Set(input.questions.map((q) => q.q));
  const seen = new Set<number>();
  const questions = v.questions
    .filter((q) => asked.has(q.q) && !seen.has(q.q) && !!seen.add(q.q))
    .sort((a, b) => a.q - b.q);
  return { ...v, questions };
}
