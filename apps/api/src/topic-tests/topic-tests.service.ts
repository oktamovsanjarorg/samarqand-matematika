import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  ERROR_CODES,
  responseSchemas,
  type AttemptResult,
  type AttemptView,
  type RoleName,
} from "@samarqand/shared";
import { AccessService } from "../access/access.service";
import { PrismaService } from "../prisma/prisma.service";
import { checkAnswer } from "../questions/check";
import { toDetail } from "../questions/codec";
import { ATTEMPT_INCLUDE, openView, resultView, type AttemptRow } from "./attempt-views";
import { heldQuestion } from "./held-questions";
import { MistakesService } from "./mistakes.service";

const published = { isPublished: true } as const;
const asJson = (v: unknown) => v as object;

/** Mavzu testlari (T-023): mashq rejimi, vaqt server bo'yicha, javoblar topshirilgandan keyin ochiladi */
@Injectable()
export class TopicTestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly mistakes: MistakesService,
  ) {}

  /** Ochiq urinish bo'lsa davom ettiradi, bo'lmasa yangisini boshlaydi */
  async start(userId: string, role: RoleName, topicId: string, mistakes = false): Promise<AttemptView> {
    const topic = await this.prisma.topic.findFirst({
      where: { id: topicId, course: published },
      select: { questions: { where: published, orderBy: { order: "asc" }, select: { id: true } } },
    });
    if (!topic || topic.questions.length === 0) throw new NotFoundException("Bu mavzuda test yoʻq");
    if (!(await this.access.hasFullAccess(userId, role)))
      throw new ForbiddenException({ code: ERROR_CODES.LOCKED, message: "Mavzu testi obuna bilan ochiladi" });

    const open = await this.prisma.topicAttempt.findFirst({
      where: { userId, topicId, submittedAt: null, mistakesOnly: mistakes },
      orderBy: { startedAt: "desc" },
      include: ATTEMPT_INCLUDE,
    });
    if (open) return openView(await this.withoutHeld(open as AttemptRow));
    const free = await this.prisma.question.findMany({
      where: { id: { in: topic.questions.map((q) => q.id) }, NOT: heldQuestion() },
      select: { id: true },
    });
    const freeIds = new Set(free.map((q) => q.id));
    const all = topic.questions.map((q) => q.id).filter((id) => freeIds.has(id));
    if (all.length === 0)
      throw new NotFoundException("Bu mavzu savollari haftalik yoki mock test yopilgach ochiladi");
    const ids = mistakes ? await this.wrongIn(userId, all) : all;
    if (ids.length === 0) throw new NotFoundException("Bu mavzuda xato qilingan savol yoʻq");
    const created = await this.prisma.topicAttempt.create({
      data: {
        userId,
        topicId,
        mistakesOnly: mistakes,
        answers: { create: ids.map((questionId, order) => ({ questionId, order })) },
      },
      include: ATTEMPT_INCLUDE,
    });
    return openView(created as AttemptRow);
  }

  /** Mavzu savollaridan oxirgi javobi xato bo'lganlari, mavzudagi tartibda (Xatolarim bilan bir xil qoida) */
  private async wrongIn(userId: string, inTopic: string[]): Promise<string[]> {
    const wrong = new Set((await this.mistakes.list(userId)).map((m) => m.item.question.id));
    return inTopic.filter((id) => wrong.has(id));
  }

  async get(userId: string, id: string): Promise<AttemptView | AttemptResult> {
    const a = await this.own(userId, id);
    return a.submittedAt ? resultView(a) : openView(a);
  }

  /** Bitta javobni saqlaydi. Shakli savol turiga mos kelmasa 400 */
  async save(userId: string, id: string, questionId: string, response: unknown): Promise<void> {
    const a = await this.ownOpen(userId, id);
    const item = a.answers.find((x) => x.question.id === questionId);
    if (!item) throw new NotFoundException("Savol bu testda yoʻq");
    if (!responseSchemas[item.question.type].safeParse(response).success)
      throw new BadRequestException("Javob shakli savol turiga mos emas");
    await this.prisma.topicAnswer.update({
      where: { attemptId_questionId: { attemptId: id, questionId } },
      data: { response: asJson(response) },
    });
  }

  /** Topshirish: har savol avtomatik tekshiriladi, natija va izohlar qaytadi */
  async submit(userId: string, id: string): Promise<AttemptResult> {
    const a = await this.ownOpen(userId, id);
    const graded = a.answers.map((x) => ({
      questionId: x.question.id,
      result: checkAnswer(toDetail(x.question), x.response),
    }));
    const correct = graded.filter((g) => g.result === "CORRECT").length;
    const submittedAt = new Date();
    const done = await this.prisma.$transaction(async (tx) => {
      // Faqat hali ochiq urinish yopiladi: parallel ikki topshirishdan bittasi o'tadi
      const closed = await tx.topicAttempt.updateMany({
        where: { id, submittedAt: null },
        data: { submittedAt, correct },
      });
      if (closed.count === 0) throw new ConflictException("Test allaqachon topshirilgan");
      for (const g of graded) {
        await tx.topicAnswer.update({
          where: { attemptId_questionId: { attemptId: id, questionId: g.questionId } },
          data: { result: g.result },
        });
      }
      return tx.topicAttempt.findUniqueOrThrow({ where: { id }, include: ATTEMPT_INCLUDE });
    });
    return resultView(done as AttemptRow);
  }

  private async own(userId: string, id: string): Promise<AttemptRow> {
    const a = await this.prisma.topicAttempt.findFirst({ where: { id, userId }, include: ATTEMPT_INCLUDE });
    // Boshqa o'quvchining urinishi ham "topilmadi": mavjudligi oshkor qilinmaydi
    if (!a) throw new NotFoundException("Test topilmadi");
    return a.submittedAt ? (a as AttemptRow) : this.withoutHeld(a as AttemptRow);
  }

  /** Urinish boshlangandan keyin haftalik yoki mockka qo'yilgan savol undan olib tashlanadi */
  private async withoutHeld(a: AttemptRow): Promise<AttemptRow> {
    const held = await this.prisma.topicAnswer.findMany({
      where: { attemptId: a.id, question: heldQuestion() },
      select: { questionId: true },
    });
    if (held.length === 0) return a;
    const ids = new Set(held.map((x) => x.questionId));
    await this.prisma.topicAnswer.deleteMany({ where: { attemptId: a.id, questionId: { in: [...ids] } } });
    return { ...a, answers: a.answers.filter((x) => !ids.has(x.question.id)) };
  }

  private async ownOpen(userId: string, id: string): Promise<AttemptRow> {
    const a = await this.own(userId, id);
    if (a.submittedAt) throw new ConflictException("Test allaqachon topshirilgan");
    return a;
  }
}
