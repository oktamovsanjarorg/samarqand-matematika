import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { personName, PERSON_SELECT } from "../common/person";
import { Ticker } from "../common/ticker";
import { ENV, type Env } from "../config/env";
import { NotifyService } from "../notify/notify.service";
import { parentWeekCard, parentWeekText } from "../notify/parent-week";
import { PrismaService } from "../prisma/prisma.service";
import { dayKey } from "../progress/progress-calc";
import { weekStarts } from "../stats/stats-calc";
import { ChildProgressService } from "./child-progress.service";

/** Yakshanba shu soatdan keyin (Toshkent): hafta darslari tugagan */
export const REPORT_HOUR = 19;
const PREFIX = "parentweek:";
const TASHKENT_MS = 5 * 3600_000;

/**
 * Ota-onaga haftalik hisobot (T-355, BR-PA03). Har ulanish (ota-ona va farzand) haftada bir marta:
 * AppSetting kaliti yuborishdan oldin egallanadi, shuning uchun qayta ishga tushganda qolganlari ketadi,
 * yuborilgani takrorlanmaydi.
 */
@Injectable()
export class ParentWeekReport implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger("HaftalikHisobot");
  private readonly ticker = new Ticker(this.log);

  constructor(
    private readonly prisma: PrismaService,
    private readonly progress: ChildProgressService,
    private readonly notify: NotifyService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onModuleInit() {
    this.ticker.start(this.env.WEEKLY_TICK_SEC, () => this.tick(new Date()));
  }

  onModuleDestroy() {
    return this.ticker.stop();
  }

  /** Yuborilgan hisobotlar soni */
  async tick(now: Date): Promise<number> {
    const local = new Date(now.getTime() + TASHKENT_MS);
    if (local.getUTCDay() !== 0 || local.getUTCHours() < REPORT_HOUR) return 0;
    const week = `${PREFIX}${weekStarts(now, 1).map(dayKey).join("")}`;
    const done = new Set(
      (
        await this.prisma.appSetting.findMany({ where: { key: { startsWith: week } }, select: { key: true } })
      ).map((s) => s.key),
    );
    const links = (await this.links()).filter((l) => !done.has(`${week}:${l.id}`));
    let sent = 0;
    for (const l of links) if ((await this.claim(`${week}:${l.id}`)) && (await this.send(l, now))) sent++;
    if (links.length)
      await this.prisma.appSetting.deleteMany({ where: { key: { startsWith: PREFIX, lt: week } } });
    return sent;
  }

  private links() {
    return this.prisma.parentLink.findMany({
      // T-406: arxivdagi o'quvchining ota-onasiga hisobot bormaydi
      where: {
        status: "APPROVED",
        student: { archivedAt: null },
        parent: { isBlocked: false, telegramId: { not: null } },
      },
      select: {
        id: true,
        parentId: true,
        student: {
          select: { id: true, userId: true, user: { select: { ...PERSON_SELECT, createdAt: true } } },
        },
      },
    });
  }

  /** Bitta farzanddagi xato qolgan ota-onalar hisobotini to'xtatmaydi */
  private async send(l: Awaited<ReturnType<ParentWeekReport["links"]>>[number], now: Date): Promise<boolean> {
    try {
      const { id, userId, user } = l.student;
      const p = await this.progress.forChild({ userId, createdAt: user.createdAt }, now);
      const card = parentWeekCard(personName(user), p);
      if (!card) return false;
      const button = this.notify.appButton("Batafsil", `?child=${id}&tab=umumiy`);
      return await this.notify.cardToUser(l.parentId, card, parentWeekText(card), button);
    } catch (e) {
      this.log.warn(`hisobot: ${e instanceof Error ? e.name : "xato"}`);
      return false;
    }
  }

  private async claim(key: string): Promise<boolean> {
    const { count } = await this.prisma.appSetting.createMany({
      data: [{ key, value: true }],
      skipDuplicates: true,
    });
    if (count === 0) return false;
    return true;
  }
}
