import { Injectable } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import type { PaymentStudentFilter, PaymentStudentRow } from "@samarqand/shared";
import { personName, PERSON_SELECT } from "../common/person";
import { PrismaService } from "../prisma/prisma.service";
import { filterWhere, searchWhere } from "../students/admin-students.service";

const SELECT = {
  id: true,
  phone: true,
  ...PERSON_SELECT,
  student: { select: { fullName: true, group: { select: { name: true } } } },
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

function toRow(u: Row, now: Date): PaymentStudentRow {
  const end = u.subscriptions[0]?.endsAt;
  const last = u.payments[0];
  return {
    id: u.id,
    name: personName(u),
    phone: u.phone,
    groupName: u.student?.group?.name ?? null,
    paidUntil: end && end > now ? end.toISOString() : null,
    lastPayment: last
      ? {
          at: (last.reviewedAt ?? last.createdAt).toISOString(),
          amountUzs: last.amountUzs,
          method: last.method,
        }
      : null,
  };
}

/** To'lovlar sahifasi (T-220): o'quvchilar obuna holati va oxirgi to'lovi bilan, qidiruv bilan */
@Injectable()
export class PaymentStudentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(filter: PaymentStudentFilter, q?: string): Promise<PaymentStudentRow[]> {
    const now = new Date();
    const rows = await this.prisma.user.findMany({
      where: { role: "STUDENT", AND: [whereOf(filter, now), searchWhere(q)] },
      orderBy: [{ student: { fullName: "asc" } }, { firstName: "asc" }],
      take: 200,
      select: SELECT,
    });
    return rows.map((r) => toRow(r, now));
  }
}
