import { Injectable } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import type { IncomeForecast } from "@samarqand/shared";
import { PrismaService } from "../prisma/prisma.service";
import { filterWhere } from "../students/admin-students.service";
import { IN_GROUP } from "./in-group";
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

/** Oy oxirigacha kutilayotgan tushum (T-364, BR-B11): faqat guruhdagi o'quvchilar */
@Injectable()
export class ForecastService {
  constructor(private readonly prisma: PrismaService) {}

  async get(now = new Date()): Promise<IncomeForecast> {
    const month = monthBounds(tashkentMonth(now));
    const student = { role: "STUDENT", isBlocked: false } as const;
    const [got, unpaid, due] = await Promise.all([
      this.prisma.payment.aggregate({
        where: { status: "APPROVED", reviewedAt: month },
        _sum: { amountUzs: true },
      }),
      this.prisma.user.findMany({
        where: { ...student, AND: [filterWhere("unpaid", now), IN_GROUP] },
        select: SELECT,
      }),
      this.prisma.user.findMany({
        where: {
          ...student,
          student: {
            acceptedAt: { not: null },
            accessMode: "AUTO",
            groupId: { not: null },
          },
          // Uzaytirilgan obuna (oy oxiridan keyin tugaydi) kirmaydi
          subscriptions: { some: { endsAt: { gt: now, lt: month.lt } }, none: { endsAt: { gte: month.lt } } },
        },
        select: SELECT,
      }),
    ]);
    return {
      receivedUzs: got._sum.amountUzs ?? 0,
      unpaid: total(unpaid),
      due: total(due),
      noPrice: [...unpaid, ...due].filter((u) => priceOf(u) === null).length,
    };
  }
}
