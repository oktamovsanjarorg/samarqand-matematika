import { Injectable } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import { PAYMENT_STATS_MONTHS, type PaymentStats } from "@samarqand/shared";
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
    const [months, payers, receipts, lapsed, current] = await Promise.all([
      this.income(month),
      this.payers(r),
      this.receipts(r),
      this.lapsed(r, now),
      this.now(now),
    ]);
    return { month, months, payers, receipts, lapsed, now: current };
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

  private async now(now: Date) {
    const u = this.prisma.user;
    const [accepted, paying, unpaid, expiring] = await Promise.all([
      u.count({ where: ACCEPTED }),
      u.count({ where: { ...ACCEPTED, subscriptions: { some: { endsAt: { gt: now } } } } }),
      u.count({ where: { role: "STUDENT", ...filterWhere("unpaid", now) } }),
      u.count({ where: { role: "STUDENT", ...filterWhere("expiring", now) } }),
    ]);
    return { accepted, paying, unpaid, expiring };
  }
}
