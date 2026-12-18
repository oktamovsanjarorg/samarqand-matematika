import { Injectable } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import { PAYMENT_STATS_MONTHS, type PaymentGroupRow, type PaymentStats } from "@samarqand/shared";
import { IN_GROUP } from "../billing/in-group";
import { PrismaService } from "../prisma/prisma.service";
import { filterWhere } from "../students/admin-students.service";
import { incomeByMonth, payersOf, shiftMonth } from "./payment-stats-calc";
import { monthRange } from "./stats-calc";

type Range = { from: Date; to: Date };

/** Qabul qilingan o'quvchi: "To'lamagan" filtri (T-110) bilan bir xil asos, to'lamaganlar + to'laganlar = hammasi */
const ACCEPTED: Prisma.UserWhereInput = {
  role: "STUDENT",
  student: { acceptedAt: { not: null }, accessMode: "AUTO" },
};

/** To'lov statistikasi (T-211): faqat ustozga (BR-B05); bekor qilingan to'lov (BR-B08) rad etilgan hisoblanadi */
@Injectable()
export class PaymentStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async month(month: string, now = new Date()): Promise<PaymentStats> {
    const r = monthRange(month);
    const [months, payers, receipts, lapsed, current, groups] = await Promise.all([
      this.income(month),
      this.payers(r),
      this.receipts(r),
      this.lapsed(r, now),
      this.now(now),
      this.groups(r, now),
    ]);
    return { month, months, payers, receipts, lapsed, now: current, groups };
  }

  /** Oylik tushum ("To'lovlar" sahifasidagi T-109 bilan bir xil: tasdiqlangan kuni bo'yicha) */
  private async income(month: string) {
    const rows = await this.prisma.payment.findMany({
      where: {
        status: "APPROVED",
        reviewedAt: {
          gte: monthRange(shiftMonth(month, 1 - PAYMENT_STATS_MONTHS)).from,
          lt: monthRange(month).to,
        },
      },
      select: { amountUzs: true, reviewedAt: true },
    });
    return incomeByMonth(month, PAYMENT_STATS_MONTHS, rows);
  }

  private async payers(r: Range) {
    const paid = await this.prisma.payment.findMany({
      where: { status: "APPROVED", reviewedAt: { gte: r.from, lt: r.to } },
      select: { userId: true },
    });
    const before = await this.prisma.payment.findMany({
      where: { status: "APPROVED", userId: { in: paid.map((p) => p.userId) }, reviewedAt: { lt: r.from } },
      distinct: ["userId"],
      select: { userId: true },
    });
    return payersOf(
      paid.map((p) => p.userId),
      new Set(before.map((b) => b.userId)),
    );
  }

  private async receipts(r: Range) {
    const rows = await this.prisma.payment.groupBy({
      by: ["status"],
      where: { createdAt: { gte: r.from, lt: r.to } },
      _count: { _all: true },
    });
    const n = (s: string) => rows.find((x) => x.status === s)?._count._all ?? 0;
    return { approved: n("APPROVED"), rejected: n("REJECTED"), pending: n("PENDING") };
  }

  /** Eng oxirgi obunasi oyda (hozirgacha) tugagan o'quvchilar */
  private async lapsed(r: Range, now: Date) {
    const to = r.to < now ? r.to : now;
    if (to <= r.from) return 0;
    const rows = await this.prisma.subscription.groupBy({
      by: ["userId"],
      where: { user: ACCEPTED },
      _max: { endsAt: true },
      having: { endsAt: { _max: { gte: r.from, lt: to } } },
    });
    return rows.length;
  }

  /**
   * T-290: faol guruhlar bo'yicha kim qarzdor. "To'lamagan" o'quvchilar ro'yxati (filterWhere) bilan bir xil
   * asos; tushum shu oyda tasdiqlangan to'lovlar, o'quvchining hozirgi guruhi bo'yicha. Qarzdori ko'p birinchi
   */
  private async groups(r: Range, now: Date): Promise<PaymentGroupRow[]> {
    const groups = await this.prisma.group.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    });
    const rows = await Promise.all(
      groups.map(async (g) => {
        const inGroup: Prisma.UserWhereInput = {
          role: "STUDENT",
          student: { acceptedAt: { not: null }, accessMode: "AUTO", groupId: g.id },
        };
        const [members, paying, unpaid, income] = await Promise.all([
          this.prisma.user.count({ where: inGroup }),
          this.prisma.user.count({ where: { ...inGroup, subscriptions: { some: { endsAt: { gt: now } } } } }),
          this.prisma.user.count({
            where: {
              AND: [{ role: "STUDENT", ...filterWhere("unpaid", now) }, { student: { groupId: g.id } }],
            },
          }),
          this.prisma.payment.aggregate({
            where: {
              status: "APPROVED",
              reviewedAt: { gte: r.from, lt: r.to },
              user: { student: { groupId: g.id } },
            },
            _sum: { amountUzs: true },
          }),
        ]);
        return { ...g, members, paying, unpaid, incomeUzs: income._sum.amountUzs ?? 0 };
      }),
    );
    return rows
      .filter((g) => g.members > 0)
      .sort((a, b) => b.unpaid - a.unpaid || a.name.localeCompare(b.name));
  }

  private async now(now: Date) {
    const u = this.prisma.user;
    const free = { role: "STUDENT", student: { acceptedAt: { not: null }, accessMode: "FREE" } } as const;
    const [accepted, paying, unpaid, expiring, freeCount] = await Promise.all([
      u.count({ where: { AND: [ACCEPTED, IN_GROUP] } }),
      u.count({ where: { AND: [ACCEPTED, IN_GROUP], subscriptions: { some: { endsAt: { gt: now } } } } }),
      u.count({ where: { role: "STUDENT", AND: [filterWhere("unpaid", now), IN_GROUP] } }),
      u.count({ where: { role: "STUDENT", AND: [filterWhere("expiring", now), IN_GROUP] } }),
      u.count({ where: { AND: [free, IN_GROUP], isBlocked: false } }),
    ]);
    return { accepted, paying, unpaid, expiring, free: freeCount };
  }
}
