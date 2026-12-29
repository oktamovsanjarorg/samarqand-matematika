import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import type { TutorChat } from "@samarqand/db";
import {
  ERROR_CODES,
  TUTOR_CHATS_SHOWN,
  type MyTutorChatRow,
  type StartTutorInput,
  type TutorChatView,
  type TutorMessageInput,
} from "@samarqand/shared";
import { AiHealth, isAccountError } from "../ai/ai-health";
import { AI_PROVIDER, type AiProvider, type SolutionPhotoInput, type TutorInput } from "../ai/ai-provider";
import { photoInputs } from "../ai/photos";
import { tashkentDayStart } from "../common/time";
import { ENV, type Env } from "../config/env";
import { StudentInsightsService } from "../insights/student-insights.service";
import { PrismaService } from "../prisma/prisma.service";
import { MediaStore } from "../storage/media-store";
import {
  EARLIER_PHOTO_NOTE,
  freeContext,
  mentionsOpenQuestion,
  OPEN_TEST_MARK,
  openTestGuard,
  PHOTO_ONLY_TEXT,
  questionContext,
} from "./tutor-context";
import { blocked, guardOpenQuestion, guardRunningTest, openQuestions } from "./tutor-guards";
import { TutorPhotosService } from "./tutor-photos.service";
import { reviewAnswer, reviewContext } from "./tutor-review";

/** Modelga yuboriladigan oxirgi xabarlar soni (xarajat chegarasi) */
const HISTORY = 20;
/** Suhbatdagi rasm shuncha oxirgi xabar ichida bo'lsa, keyingi savolda ham modelga boradi (T-353) */
const PHOTO_MEMORY = 6;
const TITLE_MAX = 80;
const BUSY = "Yordamchi hozir javob bera olmadi. Birozdan keyin urinib koʻring";
/** T-416: hisob xatosida (mablag' tugagan) qayta urinish yordam bermaydi */
const DOWN = "Yordamchi vaqtincha ishlamayapti. Savolingizni ustozingizga yozing";

/**
 * AI yordamchi (PLAN §7, BR-T01–T04). Kontekst va rejim qoidasi serverda tuziladi;
 * har xabar saqlanadi, ustoz ko'radi.
 */
@Injectable()
export class TutorService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AI_PROVIDER) private readonly ai: AiProvider,
    @Inject(ENV) private readonly env: Env,
    private readonly media: MediaStore,
    private readonly photos: TutorPhotosService,
    private readonly insights: StudentInsightsService,
    private readonly health: AiHealth,
  ) {}

  async start(userId: string, input: StartTutorInput, now: Date): Promise<TutorChatView> {
    const target = input.mode === "FREE" ? {} : { questionId: input.questionId, attemptId: input.attemptId };
    if (input.mode === "PRACTICE") {
      await this.practiceAnswer(userId, input.attemptId, input.questionId);
      await guardOpenQuestion(this.prisma, input.questionId, now);
    }
    if (input.mode === "REVIEW") await reviewAnswer(this.prisma, { userId, ...input, now });
    const where = {
      userId,
      mode: input.mode,
      questionId: target.questionId ?? null,
      attemptId: target.attemptId ?? null,
    };
    const last = await this.prisma.tutorChat.findFirst({
      where,
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { messages: true } } },
    });
    const another = input.mode === "FREE" && input.fresh && !!last?._count.messages;
    const chat = last && !another ? last : await this.prisma.tutorChat.create({ data: where });
    return this.view(chat, now);
  }

  /** O'quvchining o'z erkin suhbatlari (T-353): eskisiga qaytish uchun */
  async mine(userId: string): Promise<MyTutorChatRow[]> {
    const rows = await this.prisma.tutorChat.findMany({
      where: { userId, mode: "FREE", messages: { some: {} } },
      orderBy: { updatedAt: "desc" },
      take: TUTOR_CHATS_SHOWN,
      select: {
        id: true,
        updatedAt: true,
        messages: { where: { role: "USER" }, orderBy: { createdAt: "asc" }, take: 1, select: { text: true } },
      },
    });
    return rows.map((c) => ({
      id: c.id,
      title: (c.messages[0]?.text ?? "").slice(0, TITLE_MAX),
      lastAt: c.updatedAt.toISOString(),
    }));
  }

  async get(userId: string, chatId: string, now: Date): Promise<TutorChatView> {
    return this.view(await this.own(userId, chatId), now);
  }

  async send(userId: string, chatId: string, input: TutorMessageInput, now: Date): Promise<TutorChatView> {
    const { text } = input;
    const chat = await this.own(userId, chatId);
    if ((await this.remaining(userId, now)) <= 0)
      throw new HttpException(
        { code: ERROR_CODES.AI_LIMIT, message: "Bugungi savollar tugadi. Ertaga davom etamiz" },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    const photo = input.photoId ? await this.photos.pending(chatId, input.photoId) : null;
    const { request, hasPhoto } = await this.request(chat, text, photo?.input ?? null, now);
    const reply = await this.ai.tutor(request);
    if (!reply) throw this.unavailable();
    if (hasPhoto && reply.includes(OPEN_TEST_MARK)) throw blocked();
    await this.save(chatId, { text, reply, photoId: photo?.id ?? null }, now);
    return this.view(chat, now);
  }

  private unavailable() {
    const message = isAccountError(this.health.get()?.status ?? 0) ? DOWN : BUSY;
    return new ServiceUnavailableException({ code: ERROR_CODES.AI_UNAVAILABLE, message });
  }

  /** Modelga boradigan so'rov: rejim konteksti, tarix, yangi yoki shu suhbatda avval yuborilgan rasm */
  private async request(
    chat: TutorChat,
    text: string,
    photo: SolutionPhotoInput | null,
    now: Date,
  ): Promise<{ request: TutorInput; hasPhoto: boolean }> {
    const ctx = await this.context(chat, text, now);
    const past = await this.prisma.tutorMessage.findMany({
      where: { chatId: chat.id },
      orderBy: { createdAt: "desc" },
      take: HISTORY, // juft son: kesilgan tarix ham USER bilan boshlanadi
      select: { role: true, text: true, photo: { select: { path: true } } },
    });
    // T-353: "2-qadamni tushunmadim" desa ham model avvalgi rasmni ko'rib tursin
    const earlier = photo ? null : past.slice(0, PHOTO_MEMORY).find((m) => m.photo)?.photo;
    const resent = earlier ? await photoInputs(this.media, [earlier.path]) : [];
    const sent = photo ? [photo] : resent;
    // BR-T06: rasmni matn bilan solishtirib bo'lmaydi, ochiq test savollari modelga beriladi
    const guard = sent.length ? openTestGuard(await openQuestions(this.prisma, now)) : "";
    const note = resent.length ? EARLIER_PHOTO_NOTE : "";
    const context = [ctx.context, note, guard].filter(Boolean).join("\n\n");
    const photos = [...ctx.photos, ...sent];
    // Xabarlar juft saqlanadi (USER, ASSISTANT), tarix doim o'quvchi xabari bilan boshlanadi.
    // Faqat rasm yuborilgan xabar matni bo'sh: bo'sh matnni model API'si qabul qilmaydi
    const history = [...past.reverse(), { role: "USER" as const, text }].map((m) => ({
      role: m.role === "USER" ? ("user" as const) : ("assistant" as const),
      text: m.text || PHOTO_ONLY_TEXT,
    }));
    return { request: { mode: chat.mode, context, history, photos }, hasPhoto: sent.length > 0 };
  }

  /** O'quvchi xabari (rasmi bilan) va javob birga saqlanadi */
  private async save(chatId: string, m: { text: string; reply: string; photoId: string | null }, now: Date) {
    await this.prisma.$transaction(async (tx) => {
      const user = await tx.tutorMessage.create({
        data: { chatId, role: "USER", text: m.text, createdAt: now },
      });
      if (m.photoId) await tx.tutorPhoto.update({ where: { id: m.photoId }, data: { messageId: user.id } });
      await tx.tutorMessage.create({
        data: {
          chatId,
          role: "ASSISTANT",
          text: m.reply,
          provider: this.ai.name,
          createdAt: new Date(now.getTime() + 1),
        },
      });
      await tx.tutorChat.update({ where: { id: chatId }, data: { updatedAt: now } });
    });
  }

  /** Bugun qolgan xabarlar (BR-T03) */
  private async remaining(userId: string, now: Date) {
    const used = await this.prisma.tutorMessage.count({
      where: { role: "USER", createdAt: { gte: tashkentDayStart(now) }, chat: { userId } },
    });
    return Math.max(0, this.env.TUTOR_DAILY_LIMIT - used);
  }

  private async view(chat: TutorChat, now: Date): Promise<TutorChatView> {
    const messages = await this.prisma.tutorMessage.findMany({
      where: { chatId: chat.id },
      orderBy: { createdAt: "asc" },
      include: { photo: { select: { id: true } } },
    });
    return {
      id: chat.id,
      mode: chat.mode,
      remaining: await this.remaining(chat.userId, now),
      messages: messages.map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text,
        photoId: m.photo?.id ?? null,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  private async own(userId: string, chatId: string) {
    const chat = await this.prisma.tutorChat.findFirst({ where: { id: chatId, userId } });
    if (!chat) throw new NotFoundException("Suhbat topilmadi");
    return chat;
  }

  /** O'quvchining o'z mavzu testidagi savol (shu bilan to'liq kirish ham tekshirilgan, BR-P04) */
  private async practiceAnswer(userId: string, attemptId: string, questionId: string) {
    const answer = await this.prisma.topicAnswer.findFirst({
      where: { attemptId, questionId, attempt: { userId } },
      include: { question: true, attempt: { select: { submittedAt: true } } },
    });
    if (!answer) throw new NotFoundException("Savol topilmadi");
    return answer;
  }

  /** Rejimga qarab kontekst va (xato tahlilida) o'quvchining yechim rasmlari */
  private async context(
    chat: TutorChat,
    text: string,
    now: Date,
  ): Promise<{ context: string; photos: SolutionPhotoInput[] }> {
    await guardRunningTest(this.prisma, chat.userId, now);
    const ids = { userId: chat.userId, attemptId: chat.attemptId ?? "", questionId: chat.questionId ?? "" };
    if (chat.mode === "PRACTICE") {
      const a = await this.practiceAnswer(ids.userId, ids.attemptId, ids.questionId);
      await guardOpenQuestion(this.prisma, a.questionId, now);
      const tried = a.attempt.submittedAt ? "bor (test topshirilgan)" : "yo'q";
      return {
        context: questionContext(a.question, { response: a.response, lines: [`Urinish: ${tried}`] }),
        photos: [],
      };
    }
    if (chat.mode === "REVIEW") {
      const a = await reviewAnswer(this.prisma, { ...ids, now });
      return {
        context: reviewContext(a),
        photos: await photoInputs(
          this.media,
          a.photos.map((p) => p.path),
        ),
      };
    }
    if (mentionsOpenQuestion(text, await openQuestions(this.prisma, now))) throw blocked();
    const weak = (await this.insights.recommendations(chat.userId, now)).items;
    return { context: freeContext(weak), photos: [] };
  }
}
