import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@samarqand/db";
import {
  formatSum,
  type CashPaymentInput,
  type CashQuote,
  type GroupPaidRow,
  type MyPayment,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { personName, PERSON_SELECT } from "../common/person";
import { cashPaymentParentText, cashPaymentText } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { MY_PAYMENT_SELECT, toMyPayment } from "./payments.service";
import { quoteContext, quoteOf } from "./payment-quote";
import { monthlyPrice, PRICE_SELECT } from "./student-price";
import { extendSubscription, uzDay } from "./subscription-extend";

/**
 * Naqd to'lov (BR-B09): o'quvchi yoki ota-onasi pulni ustozga qo'lda beradi, xodim panelda qayd etadi.
 * Chek yo'q, to'lov darhol tasdiqlangan; obuna chekdagidek uzayadi (BR-B03), tushumga kiradi.
 */
@Injectable()
export class CashPaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notify: NotifyService,
  ) {}

  /** T-420: bir oynadan kelgan takroriy so'rov (internet uzilib qayta bosilgan) birinchi to'lovni qaytaradi */
  async record(actorId: string, userId: string, input: CashPaymentInput): Promise<MyPayment> {
    const done = await this.recorded(actorId, userId, input);
    if (done) return done;
    try {
      return await this.create(actorId, userId, input);
    } catch (e) {
      // Ikki so'rov bir vaqtda keldi: kalit (to'lov id si) noyob, ikkinchisi shu yerga tushadi
      const clash = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
      const first = clash ? await this.recorded(actorId, userId, input) : null;
      if (!first) throw e;
      return first;
    }
  }

  private async recorded(actorId: string, userId: string, input: CashPaymentInput) {
    if (!input.requestId) return null;
    const p = await this.prisma.payment.findUnique({
      where: { id: input.requestId },
      select: { ...MY_PAYMENT_SELECT, userId: true, planId: true, reviewedById: true },
    });
    if (!p) return null;
    const same =
      p.userId === userId &&
      p.reviewedById === actorId &&
      p.planId === input.planId &&
      p.amountUzs === (input.amountUzs ?? p.amountUzs);
    if (same && p.status === "APPROVED") return toMyPayment(p);
    throw new ConflictException(
      `Bu toʻlov allaqachon yozilgan: ${formatSum(p.amountUzs)} soʻm. Yana yozish uchun sahifani yangilang`,
    );
  }

  private async create(actorId: string, userId: string, input: CashPaymentInput): Promise<MyPayment> {
    const [student, plan] = await Promise.all([
      this.prisma.user.findFirst({ where: { id: userId, role: "STUDENT" }, select: { id: true } }),
      this.prisma.plan.findUnique({
        where: { id: input.planId },
        select: { priceUzs: true, durationDays: true },
      }),
    ]);
    if (!student) throw new NotFoundException("Oʻquvchi topilmadi");
    if (!plan) throw new NotFoundException("Tarif topilmadi");
    const amountUzs = input.amountUzs ?? plan.priceUzs;
    const { payment, endsAt } = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          id: input.requestId,
          userId,
          planId: input.planId,
          amountUzs,
          method: "CASH",
          status: "APPROVED",
          payerNote: input.note || null,
          reviewedById: actorId,
          reviewedAt: new Date(),
        },
        select: MY_PAYMENT_SELECT,
      });
      const endsAt = await extendSubscription(tx, {
        userId,
        planId: input.planId,
        paymentId: payment.id,
        durationDays: plan.durationDays,
      });
      return { payment, endsAt };
    });
    await this.audit.log({
      actorId,
      action: "payment.cash",
      entity: "Payment",
      entityId: payment.id,
      data: { userId, amountUzs, endsAt: endsAt.toISOString() },
    });
    await this.tell(userId, formatSum(amountUzs), uzDay(endsAt));
    return toMyPayment(payment);
  }

  /** Naqd oynasi uchun: hozir to'lasa qancha va qachongacha (BR-B13) */
  async quote(userId: string, planId: string): Promise<CashQuote> {
    const [student, plan, ctx] = await Promise.all([
      this.prisma.user.count({ where: { id: userId, role: "STUDENT" } }),
      this.prisma.plan.findUnique({ where: { id: planId }, select: { priceUzs: true, durationDays: true } }),
      quoteContext(this.prisma, userId),
    ]);
    if (!student) throw new NotFoundException("Oʻquvchi topilmadi");
    if (!plan) throw new NotFoundException("Tarif topilmadi");
    const q = quoteOf({ ...ctx, plan, now: new Date() });
    return { ...q, endsAt: q.endsAt.toISOString() };
  }

  /** Guruh a'zolarining obunasi qachongacha (T-216): kim to'lamagani bir qarashda ko'rinadi */
  async groupPaid(groupId: string): Promise<GroupPaidRow[]> {
    const rows = await this.prisma.studentProfile.findMany({
      where: { groupId },
      select: {
        userId: true,
        ...PRICE_SELECT,
        user: {
          select: {
            subscriptions: {
              where: { endsAt: { gt: new Date() } },
              orderBy: { endsAt: "desc" },
              take: 1,
              select: { endsAt: true },
            },
          },
        },
      },
    });
    return rows.map((r) => ({
      userId: r.userId,
      paidUntil: r.user.subscriptions[0]?.endsAt.toISOString() ?? null,
      free: r.accessMode === "FREE",
      priceUzs: monthlyPrice(r),
    }));
  }

  /** O'quvchiga va tasdiqlangan ota-onalarga: pul ustozga yetib bordi, obuna qachongacha */
  private async tell(userId: string, amount: string, until: string): Promise<void> {
    await this.notify.toUser(
      userId,
      cashPaymentText(amount, until),
      this.notify.appButton("Ilovani ochish", ""),
    );
    const links = await this.prisma.parentLink.findMany({
      where: { status: "APPROVED", student: { userId } },
      select: { parentId: true, studentId: true, student: { select: { user: { select: PERSON_SELECT } } } },
    });
    await Promise.all(
      links.map((l) =>
        this.notify.toUser(
          l.parentId,
          cashPaymentParentText(personName(l.student.user), amount, until),
          this.notify.appButton("Toʻlov sahifasi", `children/${l.studentId}/billing`),
        ),
      ),
    );
  }
}
