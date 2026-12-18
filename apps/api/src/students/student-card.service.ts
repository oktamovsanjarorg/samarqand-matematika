import { Injectable } from "@nestjs/common";
import type { AdminStudentCard } from "@samarqand/shared";
import { isFullAccess } from "../access/access-rules";
import { AccessService } from "../access/access.service";
import { MY_PAYMENT_SELECT, toMyPayment } from "../billing/payments.service";
import { monthlyPrice, PRICE_SELECT } from "../billing/student-price";
import { AttentionService } from "../insights/attention.service";
import { StudentInsightsService } from "../insights/student-insights.service";
import { mockHistory } from "../mock/mock-history";
import { MyOfflineService } from "../offline/my-offline.service";
import { PrismaService } from "../prisma/prisma.service";
import { StatsService } from "../topic-tests/stats.service";
import { weeklyHistory } from "../weekly/weekly-history";
import { AdminStudentsService } from "./admin-students.service";
import { MySchoolService } from "./my-school.service";

/** Ustoz: o'quvchining bitta sahifadagi kartasi (T-068). Faqat mavjud servislarni birlashtiradi */
@Injectable()
export class StudentCardService {
  constructor(
    private readonly students: AdminStudentsService,
    private readonly access: AccessService,
    private readonly attention: AttentionService,
    private readonly insights: StudentInsightsService,
    private readonly stats: StatsService,
    private readonly school: MySchoolService,
    private readonly offline: MyOfflineService,
    private readonly prisma: PrismaService,
  ) {}

  /** Eng oxirgi faol obuna tugashi: uzaytirilgan bo'lsa oxirgisi (BR-B03) */
  private async paidUntil(userId: string): Promise<string | null> {
    const r = await this.prisma.subscription.aggregate({
      where: { userId, endsAt: { gt: new Date() } },
      _max: { endsAt: true },
    });
    return r._max.endsAt?.toISOString() ?? null;
  }

  async get(id: string, opts = { payments: true }): Promise<AdminStudentCard> {
    const student = await this.students.get(id);
    const now = new Date();
    const [facts, reasons, recs, stats, school, offline, paidUntil, weekly, payments, mocks, price] =
      await Promise.all([
        this.access.facts(id),
        this.attention.forStudent(id),
        this.insights.recommendations(id),
        this.stats.my(id),
        this.school.get(id, now, true),
        this.offline.list(id),
        this.paidUntil(id),
        weeklyHistory(this.prisma, id, new Date(student.createdAt), { now, take: 8 }),
        this.prisma.payment.findMany({
          where: { userId: id },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: MY_PAYMENT_SELECT,
        }),
        mockHistory(this.prisma, id, { now, take: 6 }),
        this.prisma.studentProfile.findUnique({
          where: { userId: id },
          select: { ...PRICE_SELECT, group: { select: { priceUzs: true, billingMode: true } } },
        }),
      ]);
    return {
      student,
      access: {
        full: isFullAccess(facts),
        accepted: facts.accepted,
        parentApproved: facts.approvedParents > 0,
        paid: facts.paid,
        mode: facts.mode,
      },
      paidUntil,
      billingMode: price?.group?.billingMode ?? "ROLLING",
      priceUzs: monthlyPrice(price),
      reasons,
      weak: recs.items,
      stats,
      school,
      offline,
      weekly,
      payments: opts.payments ? payments.map(toMyPayment) : [],
      mocks,
    };
  }
}
