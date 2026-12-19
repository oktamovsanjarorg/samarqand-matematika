import { ForbiddenException, HttpException, HttpStatus, Injectable } from "@nestjs/common";
import {
  GROUPLESS_MESSAGES_PER_DAY,
  GROUPLESS_NOTIFY_HOURS,
  MESSAGE_MAX,
  MESSAGES_PER_HOUR,
  STAFF_ROLES,
  type BotMessageStatus,
  type MessageView,
} from "@samarqand/shared";
import type { TelegramProfile } from "@samarqand/shared/server";
import { isMember } from "../access/access-rules";
import type { JwtUser } from "../auth/decorators";
import { newMessageNote } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { UsersService } from "../users/users.service";
import { PEOPLE_SELECT, toPerson } from "./people";

const HOUR = 3_600_000;
/** Ketma-ket yozilgan xabarlarda xodimga har biri uchun alohida bot xabari ketmaydi */
const QUIET_MS = 10 * 60_000;
/** Suhbatda ko'rsatiladigan oxirgi xabarlar */
export const THREAD_LIMIT = 200;

/** O'quvchi yoki ota-ona tomoni (T-358): yozish va o'z suhbati. Xodim tomoni: AdminMessagesService */
@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
    private readonly users: UsersService,
  ) {}

  /** O'z suhbati, eskisi birinchi. Javob yozgan xodimning ismi ko'rsatilmaydi */
  async mine(userId: string): Promise<MessageView[]> {
    // T-382: bot xabarlari o'quvchiga suhbatda takrorlanmaydi: ular Telegram'da allaqachon bor
    const rows = await this.prisma.directMessage.findMany({
      where: { userId, bot: false },
      orderBy: { createdAt: "desc" },
      take: THREAD_LIMIT,
    });
    return rows.reverse().map((m) => ({
      id: m.id,
      direction: m.direction,
      text: m.text,
      author: null,
      delivered: m.delivered,
      createdAt: m.createdAt.toISOString(),
    }));
  }

  async send(u: JwtUser, text: string, now = new Date()): Promise<MessageView[]> {
    // T-351: xodim ilovani o'quvchi yoki ota-ona ko'rinishida ochgan: o'ziga o'zi yozmaydi
    if (u.view) throw new ForbiddenException("Koʻrish rejimida xabar yuborilmaydi");
    if (!(await this.receive(u.sub, text, now)))
      throw new HttpException(
        u.role === "STUDENT" && !(await this.isMemberStudent(u.sub))
          ? `Sutkada ${GROUPLESS_MESSAGES_PER_DAY} tagacha xabar yozish mumkin. Ustoz javob berguncha kuting.`
          : `Bir soatda ${MESSAGES_PER_HOUR} tagacha xabar yozish mumkin. Birozdan keyin yozing.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    return this.mine(u.sub);
  }

  /** Botga yozilgan oddiy matn (BR-X01): ilovadagi bilan bitta suhbatga tushadi */
  async fromBot(from: TelegramProfile, raw: string): Promise<BotMessageStatus> {
    const u = await this.users.upsertFromTelegram(from);
    if (u.isBlocked) return "closed";
    if (STAFF_ROLES.includes(u.role)) return "staff";
    const text = raw.trim();
    if (text.length > MESSAGE_MAX) return "long";
    return (await this.receive(u.id, text, new Date())) ? "sent" : "limit";
  }

  /** t1218: guruhga qabul qilinmagan o'quvchi (ota-onada profil yo'q: u o'quvchi emas, lekin cheklanmaydi) */
  private async isMemberStudent(userId: string): Promise<boolean> {
    const p = await this.prisma.studentProfile.findUnique({
      where: { userId },
      select: { acceptedAt: true, group: { select: { isActive: true } } },
    });
    if (!p) return true;
    return isMember({ accepted: !!p.acceptedAt, groupActive: !!p.group?.isActive });
  }

  /**
   * false: chegara oshdi. A'zo o'quvchi va ota-ona: soatiga MESSAGES_PER_HOUR (BR-X02). Guruhsiz o'quvchi (t1218):
   * sutkada GROUPLESS_MESSAGES_PER_DAY, ustozga bot xabari esa GROUPLESS_NOTIFY_HOURS da bir marta: halaqit bermaslik uchun
   */
  private async receive(userId: string, text: string, now: Date): Promise<boolean> {
    const groupless = !(await this.isMemberStudent(userId));
    const window = groupless ? 24 * HOUR : HOUR;
    const recent = await this.prisma.directMessage.findMany({
      where: { userId, direction: "IN", createdAt: { gt: new Date(now.getTime() - window) } },
      select: { createdAt: true, handledAt: true },
    });
    if (recent.length >= (groupless ? GROUPLESS_MESSAGES_PER_DAY : MESSAGES_PER_HOUR)) return false;
    await this.prisma.directMessage.create({ data: { userId, direction: "IN", text, createdAt: now } });
    const quiet = groupless ? GROUPLESS_NOTIFY_HOURS * HOUR : QUIET_MS;
    const told = recent.some((m) => !m.handledAt && now.getTime() - m.createdAt.getTime() < quiet);
    if (!told) await this.tellStaff(userId, text);
    return true;
  }

  private async tellStaff(userId: string, text: string) {
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: PEOPLE_SELECT });
    await this.notify.toStaff(
      newMessageNote(toPerson(u), text),
      this.notify.adminButton("Javob berish", `/messages/${userId}`),
      { perm: "STUDENTS" },
    );
  }
}
