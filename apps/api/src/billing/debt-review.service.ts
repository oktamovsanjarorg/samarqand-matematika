import { Injectable } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import {
  LONG_DEBT_DAYS,
  STUDYING_SNOOZE_DAYS,
  type ArchiveResult,
  type DebtReviewRow,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { ACTIVE_STUDENT } from "../common/active-student";
import { PERSON_SELECT, personName } from "../common/person";
import { PrismaService } from "../prisma/prisma.service";
import { filterWhere } from "../students/admin-students.service";

const DAY = 86_400_000;
const ago = (now: Date, days: number) => new Date(now.getTime() - days * DAY);

const SELECT = {
  id: true,
  phone: true,
  ...PERSON_SELECT,
  student: {
    select: {
      fullName: true,
      acceptedAt: true,
      groupJoinedAt: true,
      group: { select: { name: true } },
      parents: { where: { status: "APPROVED" }, take: 1, select: { phone: true } },
    },
  },
  subscriptions: { orderBy: { endsAt: "desc" }, take: 1, select: { endsAt: true } },
} satisfies Prisma.UserSelect;
type Row = Prisma.UserGetPayload<{ select: typeof SELECT }>;

/** Qachondan beri to'lamagan: oxirgi obuna oxiri; hech to'lamagan bo'lsa guruhga qo'shilgan (yoki qabul qilingan) vaqt */
const owesSince = (u: Row) =>
  u.subscriptions[0]?.endsAt ?? u.student?.groupJoinedAt ?? u.student?.acceptedAt ?? null;

/** Uzoq qarzdorlarni ko'rib chiqish (T-406, BR-B14): hech narsa o'zi arxivlanmaydi, dalil ko'rsatiladi */
@Injectable()
export class DebtReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Avval darsga kelmayotganlar, keyin qarzi eskilar */
  async list(now = new Date()): Promise<DebtReviewRow[]> {
    const users = await this.prisma.user.findMany({
      where: {
        AND: [ACTIVE_STUDENT, filterWhere("unpaid", now)],
        // Cheki tekshirilayotgan o'quvchi to'lagan bo'lishi mumkin
        payments: { none: { status: "PENDING" } },
        followUps: { none: { kind: "STUDYING", createdAt: { gt: ago(now, STUDYING_SNOOZE_DAYS) } } },
      },
      select: SELECT,
    });
    const long = users.flatMap((u) => {
      const since = owesSince(u);
      return since && since <= ago(now, LONG_DEBT_DAYS) ? [{ u, since }] : [];
    });
    const came = await this.came(
      long.map(({ u }) => u.id),
      now,
    );
    return long
      .map(({ u, since }) => ({
        id: u.id,
        name: personName(u),
        phone: u.phone,
        parentPhone: u.student?.parents[0]?.phone ?? null,
        groupName: u.student?.group?.name ?? null,
        days: Math.floor((now.getTime() - since.getTime()) / DAY),
        paidBefore: u.subscriptions.length > 0,
        lastCame: came.last.get(u.id) ?? null,
        came30: came.recent.get(u.id) ?? 0,
      }))
      .sort((a, b) => Number(a.came30 > 0) - Number(b.came30 > 0) || b.days - a.days);
  }

  /** Davomatdan: oxirgi kelgan kuni va oxirgi 30 kunda necha marta (kechikkan ham kelgan) */
  private async came(ids: string[], now: Date) {
    const where = {
      userId: { in: ids },
      status: { in: ["PRESENT", "LATE"] },
    } satisfies Prisma.AttendanceWhereInput;
    const [last, recent] = await Promise.all([
      this.prisma.attendance.groupBy({ by: ["userId"], where, _max: { date: true } }),
      this.prisma.attendance.groupBy({
        by: ["userId"],
        where: { ...where, date: { gte: ago(now, 30) } },
        _count: { _all: true },
      }),
    ]);
    return {
      last: new Map(last.map((r) => [r.userId, r._max.date?.toISOString().slice(0, 10) ?? null])),
      recent: new Map(recent.map((r) => [r.userId, r._count._all])),
    };
  }

  /** "Hali o'qiyapti": qarzdorlar ro'yxatida qoladi, ko'rib chiqishdan STUDYING_SNOOZE_DAYS kunga chiqadi */
  async studying(actorId: string, userIds: string[], on: boolean): Promise<ArchiveResult> {
    const found = await this.prisma.user.findMany({
      where: { AND: [ACTIVE_STUDENT], id: { in: userIds } },
      select: { id: true },
    });
    const ids = found.map((u) => u.id);
    if (on)
      await this.prisma.paymentFollowUp.createMany({
        data: ids.map((userId) => ({ userId, kind: "STUDYING" as const, createdById: actorId })),
      });
    else
      await this.prisma.paymentFollowUp.deleteMany({
        where: {
          userId: { in: ids },
          kind: "STUDYING",
          createdAt: { gt: ago(new Date(), STUDYING_SNOOZE_DAYS) },
        },
      });
    await this.audit.log({
      actorId,
      action: "student.studying",
      entity: "User",
      data: { userIds: ids, studying: on },
    });
    return { userIds: ids };
  }
}
