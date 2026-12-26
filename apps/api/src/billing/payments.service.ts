import { createHash } from "node:crypto";
import {
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { formatSum, type BillingView, type MyPayment } from "@samarqand/shared";
import { paymentSubmittedNote } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { quoteContext, quoteOf } from "./payment-quote";
import { PlansService } from "./plans.service";
import { MediaStore, sniffImage } from "../storage/media-store";
import { trashRecord } from "../trash/trash-people";
import { PERSON_SELECT, personName } from "../common/person";

export const MY_PAYMENT_SELECT = {
  id: true,
  amountUzs: true,
  status: true,
  method: true,
  reviewNote: true,
  createdAt: true,
  submittedById: true,
  plan: { select: { name: true } },
} as const;

type Row = {
  id: string;
  amountUzs: number;
  status: MyPayment["status"];
  method: MyPayment["method"];
  reviewNote: string | null;
  createdAt: Date;
  submittedById: string | null;
  plan: { name: string };
};
export const toMyPayment = (p: Row): MyPayment => ({
  id: p.id,
  planName: p.plan.name,
  amountUzs: p.amountUzs,
  status: p.status,
  method: p.method,
  reviewNote: p.reviewNote,
  createdAt: p.createdAt.toISOString(),
  byParent: p.submittedById !== null,
});

/** Chek yuborish: rasm tanada; by: ota-ona yuborsa uning id'si (T-120) */
export interface SubmitInput {
  planId: string;
  note: string | undefined;
  body: unknown;
  by?: string;
}

type Context = Awaited<ReturnType<typeof quoteContext>>;
/** Kalendar oyli guruhda to'liq bo'lmagan davr narxi (BR-B13); qolganda tarif narxi */
function priceNow(ctx: Context, plan: { priceUzs: number; durationDays: number }): number {
  const q = quoteOf({ ...ctx, plan, now: new Date() });
  return q.partialDays === null ? plan.priceUzs : q.amountUzs;
}

/** O'quvchi: tariflar, karta, obuna holati, chek yuborish (BR-B01, BR-B02) */
@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
    private readonly receipts: MediaStore,
    private readonly notify: NotifyService,
  ) {}

  async view(userId: string): Promise<BillingView> {
    const [plans, card, options, sub, payments, ctx] = await Promise.all([
      this.plans.active(),
      this.plans.card(),
      this.plans.options(),
      this.prisma.subscription.findFirst({
        where: { userId, endsAt: { gt: new Date() } },
        orderBy: { endsAt: "desc" },
      }),
      this.prisma.payment.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: MY_PAYMENT_SELECT,
      }),
      quoteContext(this.prisma, userId),
    ]);
    return {
      plans: plans.map((p) => ({ ...p, priceUzs: priceNow(ctx, p) })),
      card: options.online ? card : null,
      online: options.online,
      cardNote: options.online && options.note ? options.note : null,
      subscription: sub ? { endsAt: sub.endsAt.toISOString() } : null,
      payments: payments.map(toMyPayment),
    };
  }

  async submit(userId: string, { planId, note, body, by }: SubmitInput): Promise<MyPayment> {
    if (!(await this.plans.options()).online)
      throw new ForbiddenException("Onlayn toʻlov oʻchirilgan. Toʻlovni ustozga naqd bering");
    if (!Buffer.isBuffer(body) || body.length === 0) throw new BadRequestException("Chek rasmini yuboring");
    const image = sniffImage(body);
    if (!image) throw new BadRequestException("Faqat rasm (JPG, PNG, WEBP) qabul qilinadi");
    const plan = await this.prisma.plan.findFirst({ where: { id: planId, isActive: true } });
    if (!plan) throw new NotFoundException("Tarif topilmadi");

    // Ikki marta bosilsa ikkita chek yaratilmasin: o'quvchi bo'yicha qulf (BR-B02)
    const p = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`payment:${userId}`}))`;
      if (await tx.payment.count({ where: { userId, status: "PENDING" } }))
        throw new ConflictException("Avvalgi chekingiz hali tekshirilmoqda");
      return tx.payment.create({
        data: {
          userId,
          planId,
          amountUzs: priceNow(await quoteContext(tx, userId), plan),
          payerNote: note || null,
          submittedById: by ?? null,
          receiptHash: createHash("sha256").update(body).digest("hex"),
        },
        select: {
          ...MY_PAYMENT_SELECT,
          user: { select: { firstName: true, lastName: true, student: { select: { fullName: true } } } },
        },
      });
    });
    try {
      const receiptPath = await this.receipts.save("receipts", p.id, body, image.ext);
      await this.prisma.payment.update({ where: { id: p.id }, data: { receiptPath } });
    } catch (e) {
      await this.prisma.payment.delete({ where: { id: p.id } });
      throw e;
    }
    const student = p.user.student?.fullName ?? [p.user.firstName, p.user.lastName].filter(Boolean).join(" ");
    await this.notify.toStaff(
      paymentSubmittedNote({ student, plan: plan.name, amount: formatSum(plan.priceUzs), byParent: !!by }),
      this.notify.adminButton("Cheklarni koʻrish", "payments?view=cheklar"),
      { perm: "PAYMENTS" },
    );
    return toMyPayment(p);
  }

  /** Ota-onaning tasdiqlangan farzandi: o'quvchi userId (T-120) */
  async childUserId(parentId: string, studentId: string): Promise<string> {
    const link = await this.prisma.parentLink.findFirst({
      where: { parentId, studentId, status: "APPROVED" },
      select: { student: { select: { userId: true } } },
    });
    if (!link) throw new NotFoundException("Farzand topilmadi");
    return link.student.userId;
  }

  /** Noto'g'ri rasm yuborilgan bo'lsa, tekshirilguncha o'quvchi o'zi bekor qiladi; ota-ona faqat o'zinikini */
  async cancel(userId: string, id: string, by?: string): Promise<void> {
    // T-412: chek axlat qutisiga tushadi, rasmi diskda qoladi
    await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.findFirst({
        where: { id, userId, ...(by ? { submittedById: by } : {}) },
        include: { user: { select: PERSON_SELECT } },
      });
      if (!p) throw new NotFoundException("Toʻlov topilmadi");
      const { user, ...payment } = p;
      const title = `${personName(user)} · ${formatSum(payment.amountUzs)} soʻm`;
      const actorId = by ?? userId;
      await trashRecord(tx, { actorId, entity: "Payment", entityId: id, title, data: { payment } });
      const { count } = await tx.payment.deleteMany({ where: { id, status: "PENDING" } });
      if (!count) throw new ConflictException("Chek allaqachon tekshirilgan");
    });
  }
}
