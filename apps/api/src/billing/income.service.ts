import { Injectable } from "@nestjs/common";
import type { IncomeMonth } from "@samarqand/shared";
import { personName, PERSON_SELECT } from "../common/person";
import { PrismaService } from "../prisma/prisma.service";
import { monthBounds } from "./month-bounds";

const MAX_ROWS = 2000;

/** Oylik tushum (T-109): tasdiqlangan to'lovlar tasdiqlangan kuni bo'yicha; narx to'lov paytidagisi. Naqd ham (BR-B09) */
@Injectable()
export class IncomeService {
  constructor(private readonly prisma: PrismaService) {}

  private rows(month: string) {
    return this.prisma.payment.findMany({
      where: { status: "APPROVED", reviewedAt: monthBounds(month) },
      orderBy: { reviewedAt: "asc" },
      take: MAX_ROWS,
      select: {
        amountUzs: true,
        method: true,
        reviewedAt: true,
        plan: { select: { name: true } },
        user: { select: PERSON_SELECT },
      },
    });
  }

  /** t1218: shu oy uchun chiqarilgan yordamchilar oyligi (xarajat) */
  private async salaries(month: string): Promise<number> {
    const r = await this.prisma.staffSalary.aggregate({ where: { month }, _sum: { amountUzs: true } });
    return r._sum.amountUzs ?? 0;
  }

  async month(month: string): Promise<IncomeMonth> {
    const [rows, salariesUzs] = await Promise.all([this.rows(month), this.salaries(month)]);
    const byPlan = new Map<string, { name: string; count: number; sumUzs: number }>();
    for (const r of rows) {
      const p = byPlan.get(r.plan.name) ?? { name: r.plan.name, count: 0, sumUzs: 0 };
      p.count += 1;
      p.sumUzs += r.amountUzs;
      byPlan.set(r.plan.name, p);
    }
    const cash = rows.filter((r) => r.method === "CASH");
    return {
      month,
      count: rows.length,
      sumUzs: rows.reduce((s, r) => s + r.amountUzs, 0),
      cash: { count: cash.length, sumUzs: cash.reduce((s, r) => s + r.amountUzs, 0) },
      byPlan: [...byPlan.values()].sort((a, b) => b.sumUzs - a.sumUzs),
      salariesUzs,
      rows: rows.map((r) => ({
        student: personName(r.user),
        plan: r.plan.name,
        amountUzs: r.amountUzs,
        method: r.method,
        approvedAt: (r.reviewedAt ?? new Date(0)).toISOString(),
      })),
    };
  }
}
