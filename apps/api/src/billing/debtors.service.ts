import { Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import {
  REMIND_GAP_HOURS,
  type DebtRemindResult,
  type FollowUpView,
  type followUpInput,
} from "@samarqand/shared";
import type { z } from "zod";
import { AuditService } from "../audit/audit.service";
import { PERSON_SELECT, personName } from "../common/person";
import { debtParentText, debtStudentText } from "../notify/debt-texts";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { filterWhere } from "../students/admin-students.service";
import { ACTIVE_STUDENT } from "../common/active-student";

export const FOLLOW_UP_SELECT = {
  id: true,
  kind: true,
  note: true,
  promisedAt: true,
  createdAt: true,
  createdBy: { select: PERSON_SELECT },
} satisfies Prisma.PaymentFollowUpSelect;
type Row = Prisma.PaymentFollowUpGetPayload<{ select: typeof FOLLOW_UP_SELECT }>;

export const toFollowUp = (f: Row): FollowUpView => ({
  id: f.id,
  kind: f.kind,
  note: f.note,
  promisedAt: f.promisedAt?.toISOString().slice(0, 10) ?? null,
  by: f.createdBy ? personName(f.createdBy) : null,
  createdAt: f.createdAt.toISOString(),
});

const DEBTOR = {
  id: true,
  ...PERSON_SELECT,
  student: {
    select: {
      id: true,
      fullName: true,
      parents: { where: { status: "APPROVED", parent: { isBlocked: false } }, select: { parentId: true } },
    },
  },
} satisfies Prisma.UserSelect;
type Debtor = Prisma.UserGetPayload<{ select: typeof DEBTOR }>;

/** Qarzdor bilan ishlash (T-361, BR-B10): belgi qo'yish va bot orqali eslatish */
@Injectable()
export class DebtorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
    private readonly audit: AuditService,
  ) {}

  async add(actorId: string, userId: string, f: z.output<typeof followUpInput>): Promise<FollowUpView> {
    const student = { id: userId, role: "STUDENT", student: { acceptedAt: { not: null } } } as const;
    if (!(await this.prisma.user.count({ where: student })))
      throw new NotFoundException("Oʻquvchi topilmadi");
    const row = await this.prisma.paymentFollowUp.create({
      data: {
        userId,
        kind: f.kind,
        note: f.note || null,
        promisedAt: f.kind === "PROMISE" ? new Date(`${f.promisedAt}T00:00:00Z`) : null,
        createdById: actorId,
      },
      select: FOLLOW_UP_SELECT,
    });
    return toFollowUp(row);
  }

  /** Faqat hozir ham to'lamaganlarga: to'lagan, cheki tekshirilayotgan yoki yaqinda eslatilgan o'tkaziladi */
  async remind(actorId: string, userIds: string[], now = new Date()): Promise<DebtRemindResult> {
    const ids = [...new Set(userIds)];
    const since = new Date(now.getTime() - REMIND_GAP_HOURS * 3_600_000);
    const debtors = await this.prisma.user.findMany({
      where: {
        AND: [ACTIVE_STUDENT, filterWhere("unpaid", now)],
        id: { in: ids },
        payments: { none: { status: "PENDING" } },
        followUps: { none: { kind: "REMIND", createdAt: { gt: since } } },
      },
      select: DEBTOR,
    });
    const reached = await Promise.all(debtors.map((d) => this.tell(d)));
    const done = debtors.filter((_, i) => reached[i]);
    // Yetmaganlarga belgi qo'yilmaydi: ustoz ularga qo'ng'iroq qilishi kerakligini ko'radi
    await this.prisma.paymentFollowUp.createMany({
      data: done.map((d) => ({ userId: d.id, kind: "REMIND" as const, createdById: actorId })),
    });
    const result = {
      sent: done.length,
      unreachable: debtors.length - done.length,
      skipped: ids.length - debtors.length,
    };
    await this.audit.log({ actorId, action: "payment.remind", entity: "User", data: result });
    return result;
  }

  private async tell(d: Debtor): Promise<boolean> {
    const studentId = d.student?.id ?? "";
    const sent = await Promise.all([
      this.notify.toUser(d.id, debtStudentText, this.notify.appButton("Toʻlash", "billing")),
      ...(d.student?.parents ?? []).map((p) =>
        this.notify.toUser(
          p.parentId,
          debtParentText(personName(d)),
          this.notify.appButton("Toʻlash", `children/${studentId}/billing`),
        ),
      ),
    ]);
    return sent.some(Boolean);
  }
}
