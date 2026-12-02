import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { Ticker } from "../common/ticker";
import { ENV, type Env } from "../config/env";
import { PERSON_SELECT, personName } from "../common/person";
import {
  subscriptionEndedParentText,
  subscriptionEndedText,
  subscriptionEndingParentText,
  subscriptionEndingText,
  subscriptionOverdueParentText,
  subscriptionOverdueText,
} from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";

const DAY = 24 * 60 * 60 * 1000;
/** Necha kun oldin eslatiladi */
export const RENEW_REMINDER_DAYS = 3;
/** Tugaganidan necha kun keyin, hali to'lanmagan bo'lsa, yana eslatiladi (T-230) */
export const OVERDUE_REMINDER_DAYS = 3;

type Due = { id: string; userId: string; endsAt: Date };

interface Stage {
  stage: 1 | 2 | 3;
  /** Obuna tugashi shu oraliqda bo'lsa (now ga nisbatan) */
  window: (now: Date) => { gt: Date; lte: Date };
  student: (s: Due) => string;
  parent: (child: string, s: Due) => string;
}

const at = (now: Date, days: number) => new Date(now.getTime() + days * DAY);

/**
 * Bosqichlar (BR-B06): 1) tugashiga 3 kun qolganda, 2) tugaganda, 3) tugaganiga 3 kun bo'lib hali
 * to'lanmagan bo'lsa. Har biri o'quvchiga va tasdiqlangan ota-onaga (T-230). Oyna bir kunlik: server
 * o'chiq turgan bo'lsa eskirgan bosqich yuborilmaydi.
 */
const STAGES: Stage[] = [
  {
    stage: 1,
    window: (now) => ({ gt: now, lte: at(now, RENEW_REMINDER_DAYS) }),
    student: (s) => subscriptionEndingText(s.endsAt),
    parent: (child, s) => subscriptionEndingParentText(child, s.endsAt),
  },
  {
    stage: 2,
    window: (now) => ({ gt: at(now, -1), lte: now }),
    student: () => subscriptionEndedText,
    parent: (child) => subscriptionEndedParentText(child),
  },
  {
    stage: 3,
    window: (now) => ({ gt: at(now, -OVERDUE_REMINDER_DAYS - 1), lte: at(now, -OVERDUE_REMINDER_DAYS) }),
    student: () => subscriptionOverdueText(OVERDUE_REMINDER_DAYS),
    parent: (child) => subscriptionOverdueParentText(child, OVERDUE_REMINDER_DAYS),
  },
];

/**
 * Obuna eslatmalari (T-090, T-230, BR-B06). Faqat foydalanuvchining eng oxirgi obunasi hisobga
 * olinadi (uzaytirilgan bo'lsa eslatma yo'q), tekshirilayotgan chek bo'lsa ham yuborilmaydi.
 * Har bosqich bir marta (shartli updateMany).
 */
@Injectable()
export class SubscriptionReminders implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger("Subscription");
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

  async tick(now: Date) {
    for (const st of STAGES)
      for (const s of await this.due(st.stage, st.window(now)))
        if (await this.claim(s, st.stage)) {
          await this.notify.toUser(s.userId, st.student(s), this.renew());
          await this.toParents(s, st);
        }
  }

  /** Bosqichi hali yuborilmagan, AUTO rejimdagi faol o'quvchining eng oxirgi obunasi */
  private async due(stage: Stage["stage"], endsAt: { gt: Date; lte: Date }): Promise<Due[]> {
    const rows = await this.prisma.subscription.findMany({
      where: {
        reminderStage: { lt: stage },
        endsAt,
        user: {
          role: "STUDENT",
          isBlocked: false,
          student: { accessMode: "AUTO" },
          payments: { none: { status: "PENDING" } },
        },
      },
      select: { id: true, userId: true, endsAt: true },
    });
    if (!rows.length) return [];
    const latest = await this.prisma.subscription.groupBy({
      by: ["userId"],
      where: { userId: { in: rows.map((r) => r.userId) } },
      _max: { endsAt: true },
    });
    const last = new Map(latest.map((l) => [l.userId, l._max.endsAt?.getTime() ?? 0]));
    return rows.filter((r) => r.endsAt.getTime() >= (last.get(r.userId) ?? 0));
  }

  private renew() {
    return this.notify.appButton("Obunani uzaytirish", "billing");
  }

  private async claim(s: Due, stage: Stage["stage"]): Promise<boolean> {
    const r = await this.prisma.subscription.updateMany({
      where: { id: s.id, reminderStage: { lt: stage } },
      data: { reminderStage: stage },
    });
    return r.count > 0;
  }

  private async toParents(s: Due, st: Stage) {
    const links = await this.prisma.parentLink.findMany({
      where: { status: "APPROVED", student: { userId: s.userId } },
      select: { parentId: true, studentId: true, student: { select: { user: { select: PERSON_SELECT } } } },
    });
    // T-122: ota-ona farzandi uchun o'zi to'lay oladi (BR-B07)
    await Promise.all(
      links.map((l) =>
        this.notify.toUser(
          l.parentId,
          st.parent(personName(l.student.user), s),
          this.notify.appButton("Obunani toʻlash", `children/${l.studentId}/billing`),
        ),
      ),
    );
  }
}
