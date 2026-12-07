import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { Prisma } from "@samarqand/db";
import { Ticker } from "../common/ticker";
import { tashkentDate } from "../common/time";
import { ENV, type Env } from "../config/env";
import { attendanceReminderNote } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { lessonsToday, minutesNow } from "./lessons-today";

/** Dars boshlanganidan shuncha daqiqa o'tib ham davomat olinmagan bo'lsa eslatiladi */
export const REMIND_AFTER_MIN = 90;

/**
 * T-270: jadvalda vaqti bor guruhning bugungi darsi o'tib, davomat hali to'liq olinmagan bo'lsa, ustoz va
 * "Guruhlar" huquqli yordamchilarga bitta bot eslatmasi. Har guruhga kuniga bir marta (AppSetting kaliti).
 * Vaqti yozilmagan guruhga eslatma yo'q: dars qachon tugashi noma'lum
 */
@Injectable()
export class AttendanceReminder implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger("DavomatEslatma");
  private readonly ticker = new Ticker(this.log);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onModuleInit() {
    this.ticker.start(this.env.WEEKLY_TICK_SEC, () => this.tick(new Date()));
  }

  onModuleDestroy() {
    return this.ticker.stop();
  }

  /** Eslatma yuborilgan guruhlar soni */
  async tick(now: Date): Promise<number> {
    const day = tashkentDate(now).toISOString().slice(0, 10);
    const late = (await lessonsToday(this.prisma, now)).filter(
      (l) =>
        l.minutes !== null &&
        l.members > 0 &&
        l.marked < l.members &&
        minutesNow(now) >= l.minutes + REMIND_AFTER_MIN,
    );
    let sent = 0;
    for (const l of late) {
      if (!(await this.claim(`attrem:${day}:${l.groupId}`))) continue;
      await this.notify.toStaff(
        attendanceReminderNote(l.name, l.time ?? "", l.marked, l.members),
        this.notify.adminButton("Davomatni ochish", `attendance?group=${l.groupId}`),
        { perm: "GROUPS" },
      );
      sent++;
    }
    return sent;
  }

  private async claim(key: string): Promise<boolean> {
    try {
      await this.prisma.appSetting.create({ data: { key, value: true } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return false;
      throw e;
    }
    await this.prisma.appSetting.deleteMany({
      where: { key: { startsWith: "attrem:", lt: `attrem:${key.slice(7, 17)}` } },
    });
    return true;
  }
}
