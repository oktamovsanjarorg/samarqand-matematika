import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { QuickPolicy } from "@samarqand/db";
import type {
  AdminQuickResults,
  AdminQuickSheet,
  QuickItemStat,
  QuickKey,
  QuickResultView,
  QuickState,
} from "@samarqand/shared";
import { personName } from "../common/person";
import { RANKED } from "../common/ranked";
import { PrismaService } from "../prisma/prisma.service";
import { QuickDraftService } from "./quick-draft.service";
import { gradeQuick } from "./quick-grade";
import { asAnswers, asKey, asSections, keyMissing, windowOf } from "./quick-views";

/** Ism ro'yxatdagi to'liq ism bo'yicha (Telegram ismi emas), guruh bilan */
const USER = {
  firstName: true,
  lastName: true,
  student: { select: { fullName: true, group: { select: { name: true } } } },
} as const;

/** T-415: nashrdan keyin savol qo'shilib, kaliti hali yozilmagan: ball hozircha noto'g'ri chiqardi */
const FIXING = "Ustoz testni tuzatyapti, natija birozdan keyin chiqadi";

/** Siyosat ruxsat beradimi; bermasa o'quvchiga tushuntirish */
function allowed(p: QuickPolicy, closed: boolean, what: string): string | null {
  if (p === "NOW" || (p === "AFTER_CLOSE" && closed)) return null;
  return p === "NEVER"
    ? `Ustoz ${what} koʻrsatmaydi`
    : `${what[0]?.toUpperCase()}${what.slice(1)} test yopilgach chiqadi`;
}

/** Natijalar: o'quvchiga siyosat bo'yicha (T-339), ustozga to'liq va savol tahlili (T-340) */
@Injectable()
export class QuickResultsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly drafts: QuickDraftService,
  ) {}

  private async place(testId: string, score: number) {
    const [above, of] = await Promise.all([
      this.prisma.quickAttempt.count({
        where: { testId, ...RANKED, submittedAt: { not: null }, score: { gt: score } },
      }),
      this.prisma.quickAttempt.count({ where: { testId, ...RANKED, submittedAt: { not: null } } }),
    ]);
    return { place: above + 1, of };
  }

  async student(userId: string, attemptId: string): Promise<QuickResultView> {
    const a = await this.prisma.quickAttempt.findFirst({
      where: { id: attemptId, userId },
      include: { test: true },
    });
    if (!a) throw new NotFoundException("Urinish topilmadi");
    if (!a.submittedAt) throw new ConflictException("Test hali topshirilmagan");
    const t = a.test;
    const closed = windowOf(t, new Date()) === "closed";
    const key = asKey(t.answerKey, t.questionCount);
    const resultHint = allowed(t.showResult, closed, "natijani") ?? (keyMissing(key) ? FIXING : null);
    const answersHint = allowed(t.showAnswers, closed, "javoblarni");
    const answers = asAnswers(a.answers);
    const grade = resultHint ? null : gradeQuick(asSections(t.sections), key, answers);
    return {
      attemptId: a.id,
      title: t.title,
      grade,
      resultHint,
      rank: grade ? await this.place(t.id, grade.score) : null,
      review:
        grade && !answersHint
          ? grade.states.map((state, i) => ({
              q: i + 1,
              state,
              yours: answers[String(i + 1)] ?? null,
              expected: key[i] ?? { t: "void" as const },
            }))
          : null,
      submittedAt: a.submittedAt.toISOString(),
    };
  }

  async admin(testId: string): Promise<AdminQuickResults> {
    const t = await this.prisma.quickTest.findUnique({ where: { id: testId } });
    if (!t) throw new NotFoundException("Test topilmadi");
    const attempts = await this.prisma.quickAttempt.findMany({
      // T-351: xodimning sinov urinishi natijalarga va o'rtachaga kirmaydi
      where: { testId, ...RANKED },
      orderBy: [{ score: { sort: "desc", nulls: "last" } }, { submittedAt: "asc" }],
      include: { user: { select: USER } },
    });
    // Teng ball — teng o'rin: o'quvchi ko'radigan o'rin bilan bir xil (T-415)
    const scores = attempts.flatMap((a) => (a.submittedAt ? [a.score ?? 0] : []));
    const rows = attempts.map((a) => ({
      attemptId: a.id,
      userId: a.userId,
      name: personName(a.user),
      groupName: a.user.student?.group?.name ?? null,
      submittedAt: a.submittedAt?.toISOString() ?? null,
      score: a.submittedAt ? a.score : null,
      maxScore: a.maxScore,
      correct: a.correct,
      wrong: a.wrong,
      blank: a.blank,
      rank: a.submittedAt ? scores.indexOf(a.score ?? 0) + 1 : null,
    }));
    const done = attempts.filter((a) => a.submittedAt && a.score !== null);
    const average = done.length
      ? Math.round((done.reduce((s, a) => s + (a.score ?? 0), 0) / done.length) * 10) / 10
      : null;
    return { rows, average, items: itemStats(asKey(t.answerKey, t.questionCount), done) };
  }

  /** Bitta o'quvchining javob varaqasi: joriy kalit bo'yicha (kalit tuzatilgan bo'lsa ham to'g'ri) */
  async sheet(testId: string, attemptId: string): Promise<AdminQuickSheet> {
    const a = await this.prisma.quickAttempt.findFirst({
      where: { id: attemptId, testId },
      include: { test: true, user: { select: USER } },
    });
    if (!a) throw new NotFoundException("Urinish topilmadi");
    const key = asKey(a.test.answerKey, a.test.questionCount);
    const answers = asAnswers(a.answers);
    const { states } = gradeQuick(asSections(a.test.sections), key, answers);
    return {
      attemptId: a.id,
      name: personName(a.user),
      groupName: a.user.student?.group?.name ?? null,
      startedAt: a.startedAt.toISOString(),
      submittedAt: a.submittedAt?.toISOString() ?? null,
      score: a.submittedAt ? a.score : null,
      maxScore: a.maxScore,
      draft: await this.drafts.adminView(a.id),
      rows: states.map((state, i) => ({
        q: i + 1,
        state,
        yours: answers[String(i + 1)] ?? null,
        expected: key[i] ?? null,
      })),
    };
  }
}

/** Savol bo'yicha: to'g'ri foizi va eng ko'p yozilgan xato javob (distraktor) */
export function itemStats(key: QuickKey, done: { answers: unknown; states: unknown }[]): QuickItemStat[] {
  return key.map((expected, i) => {
    const q = String(i + 1);
    const wrong = new Map<string, number>();
    let correct = 0;
    let answered = 0;
    for (const a of done) {
      const state = (a.states as QuickState[])[i];
      const value = asAnswers(a.answers)[q];
      if (value) answered++;
      if (state === "correct" || state === "void") correct++;
      if (state === "wrong" && value)
        wrong.set(value.toLowerCase(), (wrong.get(value.toLowerCase()) ?? 0) + 1);
    }
    const top = [...wrong.entries()].sort((x, y) => y[1] - x[1])[0];
    return {
      q: i + 1,
      correctPct: done.length ? Math.round((correct / done.length) * 100) : 0,
      answered,
      topWrong: top ? { value: top[0], count: top[1] } : null,
      expected,
    };
  });
}
