import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import { STAFF_ROLES, type ThreadFilter, type ThreadRow, type ThreadView } from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PERSON_SELECT, personName } from "../common/person";
import { messageReplyText } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { searchWhere } from "../students/admin-students.service";
import { THREAD_LIMIT } from "./messages.service";
import { PEOPLE_SELECT, toPerson } from "./people";

/** Ro'yxatdagi suhbatlar */
const LIST_LIMIT = 200;
const WAITING = { direction: "IN", handledAt: null } satisfies Prisma.DirectMessageWhereInput;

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

  /** Javob kutayotganlar birinchi, keyin oxirgi xabari yangisi. Ota-ona farzandi ismi bilan ham topiladi */
  async list(filter: ThreadFilter, q?: string): Promise<ThreadRow[]> {
    const person = searchWhere(q);
    const user: Prisma.UserWhereInput = q?.trim()
      ? { OR: [person, { children: { some: { status: "APPROVED", student: { user: person } } } }] }
      : {};
    const failed = await this.failed();
    const only =
      filter === "waiting"
        ? { messages: { some: WAITING } }
        : filter === "problems"
          ? { id: { in: [...failed] } }
          : {};
    const last = await this.prisma.directMessage.findMany({
      where: { user: { ...user, ...only } },
      orderBy: { createdAt: "desc" },
      distinct: ["userId"],
      take: LIST_LIMIT,
    });
    const ids = last.map((m) => m.userId);
    const [people, waiting] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: ids } }, select: PEOPLE_SELECT }),
      this.prisma.directMessage.groupBy({
        by: ["userId"],
        where: { userId: { in: ids }, ...WAITING },
        _count: { _all: true },
      }),
    ]);
    const who = new Map(people.map((u) => [u.id, toPerson(u)]));
    const count = new Map(waiting.map((w) => [w.userId, w._count._all]));
    return last
      .flatMap((m): ThreadRow[] => {
        const p = who.get(m.userId);
        if (!p) return [];
        return [
          {
            ...p,
            lastText: m.text.slice(0, 140),
            lastAt: m.createdAt.toISOString(),
            lastDirection: m.direction,
            waiting: count.get(m.userId) ?? 0,
            problem: failed.has(m.userId),
          },
        ];
      })
      .sort((a, b) => Number(b.waiting > 0) - Number(a.waiting > 0));
  }

  /** T-380: oxirgi javobi Telegram'ga yetmaganlar (botni bloklagan): "Muammolar" filtri va qizil belgi */
  private async failed(): Promise<Set<string>> {
    const last = await this.prisma.directMessage.findMany({
      where: { direction: "OUT" },
      orderBy: { createdAt: "desc" },
      distinct: ["userId"],
      select: { userId: true, delivered: true },
    });
    return new Set(last.flatMap((m) => (m.delivered ? [] : [m.userId])));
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
      messages: rows.reverse().map((m) => ({
        id: m.id,
        direction: m.direction,
        text: m.text,
        author: m.author ? personName(m.author) : null,
        delivered: m.delivered,
        createdAt: m.createdAt.toISOString(),
      })),
    };
  }

  /** Javob yoki birinchi xabar: saqlanadi va bot orqali egasiga ketadi (BR-X03) */
  async reply(actorId: string, userId: string, text: string): Promise<ThreadView> {
    const u = await this.owner(userId);
    if (u.telegramId === null || u.isBlocked)
      throw new BadRequestException("Bu odam botga kirmagan yoki bloklangan: xabar yetib bormaydi");
    // Yuborish paytida kelgan yangi xabar "javob berilgan" bo'lib qolmasin
    const now = new Date();
    const delivered = await this.notify.toUser(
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
