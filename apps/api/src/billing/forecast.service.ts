import { Injectable } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import type { IncomeForecast } from "@samarqand/shared";
import { PrismaService } from "../prisma/prisma.service";
import { filterWhere } from "../students/admin-students.service";
import { ACTIVE_STUDENT } from "../common/active-student";
import { monthBounds, tashkentMonth } from "./month-bounds";
import { monthlyPrice, PRICE_SELECT } from "./student-price";

const SELECT = {
  student: { select: PRICE_SELECT },
  payments: {
    where: { status: "APPROVED" },
    orderBy: { reviewedAt: "desc" },
    take: 1,
    select: { amountUzs: true },
  },
} satisfies Prisma.UserSelect;
type Row = Prisma.UserGetPayload<{ select: typeof SELECT }>;

/** Kutilayotgan summa: guruh oylik narxi chegirma bilan (T-398), bo'lmasa o'zining oxirgi to'lovi */
const priceOf = (u: Row) => monthlyPrice(u.student) ?? u.payments[0]?.amountUzs ?? null;
const total = (rows: Row[]) => ({
  count: rows.length,
  sumUzs: rows.reduce((s, u) => s + (priceOf(u) ?? 0), 0),
});

/** Oy oxirigacha kutilayotgan tushum (T-364, BR-B11): faqat faol o'quvchilar (BR-S13) */
@Injectable()
export class ForecastService {
  constructor(private readonly prisma: PrismaService) {}

  async get(now = new Date()): Promise<IncomeForecast> {
    const month = monthBounds(tashkentMonth(now));
    const paid = { status: "APPROVED", reviewedAt: month } as const;
    const [got, all, unpaid, due] = await Promise.all([
      this.prisma.payment.aggregate({ where: { ...paid, user: ACTIVE_STUDENT }, _sum: { amountUzs: true } }),
      this.prisma.payment.aggregate({ where: paid, _sum: { amountUzs: true } }),
      this.prisma.user.findMany({
        where: { AND: [ACTIVE_STUDENT, filterWhere("unpaid", now)] },
        select: SELECT,
      }),
      this.prisma.user.findMany({
        where: {
          AND: [ACTIVE_STUDENT, { student: { is: { accessMode: "AUTO" } } }],
          // Uzaytirilgan obuna (oy oxiridan keyin tugaydi) kirmaydi
          subscriptions: { some: { endsAt: { gt: now, lt: month.lt } }, none: { endsAt: { gte: month.lt } } },
        },
        select: SELECT,
      }),
    ]);
    const receivedUzs = got._sum.amountUzs ?? 0;
    return {
      receivedUzs,
      outsideUzs: (all._sum.amountUzs ?? 0) - receivedUzs,
      unpaid: total(unpaid),
      due: total(due),
      noPrice: [...unpaid, ...due].filter((u) => priceOf(u) === null).length,
    };
  }
}
