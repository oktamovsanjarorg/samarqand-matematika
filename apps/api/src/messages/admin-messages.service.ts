import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import {
  STAFF_ROLES,
  type MessageView,
  type ThreadFilter,
  type ThreadPerson,
  type ThreadRow,
  type ThreadView,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PERSON_SELECT, personName } from "../common/person";
import { messageReplyText } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { THREAD_LIMIT } from "./messages.service";
import { activityFor } from "./activity";
import { findPeople, threadList, WAITING } from "./thread-list";
import { PEOPLE_SELECT, toPerson } from "./people";

/** T-382: yozishma va ilovadagi ishlar bitta tasmada; yozishmaning eng eskisidan oldingi faollik ko'rsatilmaydi */
function merge(list: MessageView[], events: MessageView[]): MessageView[] {
  const from = list.length >= THREAD_LIMIT ? (list[0]?.createdAt ?? "") : "";
  return [...list, ...events.filter((e) => e.createdAt >= from)].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
}

/** Javob kutayotgan suhbatlar soni (bosh sahifa va menyu belgisi) */
export const waitingThreads = async (prisma: PrismaService) =>
  (await prisma.directMessage.groupBy({ by: ["userId"], where: WAITING })).length;

/** Xodim tomoni (T-358): suhbatlar, javob, "Javob shart emas" */
@Injectable()
export class AdminMessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
    private readonly audit: AuditService,
  ) {}

  list(filter: ThreadFilter, q?: string): Promise<ThreadRow[]> {
    return threadList(this.prisma, filter, q);
  }

  people(q: string): Promise<ThreadPerson[]> {
    return findPeople(this.prisma, q);
  }

  async thread(userId: string): Promise<ThreadView> {
    const u = await this.owner(userId);
    const rows = await this.prisma.directMessage.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: THREAD_LIMIT,
      include: { author: { select: PERSON_SELECT } },
    });
    return {
      ...toPerson(u),
      phone: u.phone,
      reachable: u.telegramId !== null && !u.isBlocked,
      waiting: rows.filter((m) => m.direction === "IN" && !m.handledAt).length,
      messages: merge(
        rows.reverse().map((m) => ({
          id: m.id,
          direction: m.direction,
          text: m.text,
          author: m.author ? personName(m.author) : null,
          delivered: m.delivered,
          createdAt: m.createdAt.toISOString(),
          kind: m.bot ? ("bot" as const) : ("text" as const),
        })),
        await activityFor(this.prisma, userId),
      ),
    };
  }

  /** Javob yoki birinchi xabar: saqlanadi va bot orqali egasiga ketadi (BR-X03) */
  async reply(actorId: string, userId: string, text: string): Promise<ThreadView> {
    const u = await this.owner(userId);
    if (u.telegramId === null || u.isBlocked)
      throw new BadRequestException("Bu odam botga kirmagan yoki bloklangan: xabar yetib bormaydi");
    // Yuborish paytida kelgan yangi xabar "javob berilgan" bo'lib qolmasin
    const now = new Date();
    const delivered = await this.notify.replyToUser(
      userId,
      messageReplyText(text),
      this.notify.appButton("💬 Javob yozish", "/messages"),
    );
    await this.prisma.$transaction([
      this.prisma.directMessage.create({
        data: { userId, direction: "OUT", text, authorId: actorId, delivered, createdAt: now },
      }),
      this.prisma.directMessage.updateMany({
        where: { userId, ...WAITING, createdAt: { lte: now } },
        data: { handledAt: now },
      }),
    ]);
    // Matn jurnalga yozilmaydi: suhbatning o'zida turadi
    await this.audit.log({ actorId, action: "message.reply", entity: "User", entityId: userId });
    return this.thread(userId);
  }

  /** "Javob shart emas": suhbat navbatdan chiqadi */
  async handled(userId: string): Promise<ThreadView> {
    await this.owner(userId);
    await this.prisma.directMessage.updateMany({
      where: { userId, ...WAITING },
      data: { handledAt: new Date() },
    });
    return this.thread(userId);
  }

  private async owner(userId: string) {
    const u = await this.prisma.user.findFirst({
      where: { id: userId, role: { notIn: [...STAFF_ROLES] } },
      select: PEOPLE_SELECT,
    });
    if (!u) throw new NotFoundException("Suhbat egasi topilmadi");
    return u;
  }
}
