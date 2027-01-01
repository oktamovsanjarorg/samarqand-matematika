import { Injectable } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import { discountOf, type PaymentStudentFilter, type PaymentStudentRow } from "@samarqand/shared";
import { FOLLOW_UP_SELECT, toFollowUp } from "./debtors.service";
import { monthlyPrice } from "./student-price";
import { ACTIVE_STUDENT } from "../common/active-student";
import { personName, PERSON_SELECT } from "../common/person";
import { PrismaService } from "../prisma/prisma.service";
import { filterWhere, LIST_LIMIT, searchWhere } from "../students/admin-students.service";

const SELECT = {
  id: true,
  phone: true,
  ...PERSON_SELECT,
  telegramId: true,
  student: {
    select: {
      fullName: true,
      accessMode: true,
      discountPct: true,
      discountUzs: true,
      group: { select: { name: true, priceUzs: true } },
      parents: { where: { status: "APPROVED" }, take: 1, select: { phone: true } },
    },
  },
  followUps: { orderBy: { createdAt: "desc" }, take: 5, select: FOLLOW_UP_SELECT },
  subscriptions: { orderBy: { endsAt: "desc" }, take: 1, select: { endsAt: true } },
  payments: {
    where: { status: "APPROVED" },
    orderBy: { reviewedAt: "desc" },
    take: 1,
    select: { reviewedAt: true, createdAt: true, amountUzs: true, method: true },
  },
} satisfies Prisma.UserSelect;
type Row = Prisma.UserGetPayload<{ select: typeof SELECT }>;

/** "all" va "paid" faqat qabul qilinganlar; "unpaid", "expiring" o'quvchilar ro'yxatidagi bilan bir xil */
function whereOf(filter: PaymentStudentFilter, now: Date): Prisma.UserWhereInput {
  if (filter === "unpaid" || filter === "expiring") return filterWhere(filter, now);
  const accepted: Prisma.UserWhereInput = { student: { acceptedAt: { not: null } } };
  if (filter === "paid") return { ...accepted, subscriptions: { some: { endsAt: { gt: now } } } };
  return accepted;
}

const lastPaid = (u: Row) => {
  const p = u.payments[0];
  return p ? { at: p.reviewedAt ?? p.createdAt, amountUzs: p.amountUzs, method: p.method } : null;
};

/** T-361: faqat qarz ochiq bo'lsa va oxirgi to'lovdan keyin yozilganlari */
function openFollowUps(u: Row, active: boolean) {
  const paidAt = lastPaid(u)?.at;
  return active ? [] : u.followUps.filter((f) => !paidAt || f.createdAt > paidAt).map(toFollowUp);
}

const studentOf = (u: Row) => ({
  groupName: u.student?.group?.name ?? null,
  parentPhone: u.student?.parents[0]?.phone ?? null,
  free: u.student?.accessMode === "FREE",
  discount: discountOf(u.student),
  priceUzs: monthlyPrice(u.student),
});

function toRow(u: Row, now: Date): PaymentStudentRow {
  const end = u.subscriptions[0]?.endsAt;
  const active = !!end && end > now;
  const last = lastPaid(u);
  return {
    id: u.id,
    name: personName(u),
    phone: u.phone,
    ...studentOf(u),
    paidUntil: active ? end.toISOString() : null,
    expiredAt: end && !active ? end.toISOString() : null,
    lastPayment: last && { ...last, at: last.at.toISOString() },
    followUps: openFollowUps(u, active),
    reachable: u.telegramId !== null || !!studentOf(u).parentPhone,
  };
}

/** To'lovlar sahifasi (T-220): faol o'quvchilar (BR-S13) obuna holati va oxirgi to'lovi bilan, qidiruv bilan */
@Injectable()
export class PaymentStudentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** t1218: `hidden` (faqat naqd huquqli yordamchi): oxirgi to'lov va qarz ishlari olib tashlanadi */
  async list(
    filter: PaymentStudentFilter,
    q?: string,
    opts?: { hidden: boolean },
  ): Promise<PaymentStudentRow[]> {
    const now = new Date();
    const rows = await this.prisma.user.findMany({
      where: { AND: [ACTIVE_STUDENT, whereOf(filter, now), searchWhere(q)] },
      orderBy: [{ student: { fullName: "asc" } }, { firstName: "asc" }],
      take: LIST_LIMIT,
      select: SELECT,
    });
    const list = rows.map((r) => toRow(r, now));
    return opts?.hidden ? list.map((r) => ({ ...r, lastPayment: null, followUps: [] })) : list;
  }
}
