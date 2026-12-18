import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { PaidUntilInput } from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { tashkentDayStart } from "./billing-period";

const DAY = 86_400_000;
const MAX_AHEAD_DAYS = 400;

/**
 * t1218: "sanadan sanagacha" (ROLLING) guruhda o'quvchi to'lov muddatini qo'lda o'zgartirish. Sabab majburiy,
 * auditga eski va yangi sana bilan yoziladi. Kalendar va umumiy sanali guruhlarda muddat guruhdan keladi.
 */
@Injectable()
export class PaidUntilService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async set(actorId: string, userId: string, input: PaidUntilInput, now = new Date()): Promise<Date> {
    const profile = await this.prisma.studentProfile.findFirst({
      where: { userId, acceptedAt: { not: null }, user: { role: "STUDENT" } },
      select: { group: { select: { billingMode: true } } },
    });
    if (!profile) throw new NotFoundException("Oʻquvchi topilmadi");
    if (profile.group && profile.group.billingMode !== "ROLLING")
      throw new BadRequestException(
        "Bu guruhda muddat guruh sozlamasidan keladi: sanani u yerda oʻzgartiring",
      );
    const endsAt = tashkentDayStart(input.date);
    if (endsAt.getTime() > now.getTime() + MAX_AHEAD_DAYS * DAY)
      throw new BadRequestException("Sana juda uzoq: eng koʻpi bilan 400 kun oldinga");
    const before = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`subscription:${userId}`}))`;
      const last = await tx.subscription.findFirst({
        where: { userId },
        orderBy: { endsAt: "desc" },
        select: { id: true, endsAt: true },
      });
      if (!last) throw new BadRequestException("Obuna yoʻq: avval toʻlov kiriting");
      if (endsAt > last.endsAt) {
        await tx.subscription.update({ where: { id: last.id }, data: { endsAt, reminderStage: 0 } });
      } else {
        // Qisqartirilganda sanadan keyin qolgan davrlar ham kesiladi: aks holda eski obuna muddatni ushlab turadi
        await tx.subscription.updateMany({
          where: { userId, endsAt: { gt: endsAt } },
          data: { endsAt, reminderStage: 0 },
        });
        await tx.subscription.updateMany({
          where: { userId, startsAt: { gt: endsAt } },
          data: { startsAt: endsAt },
        });
      }
      return last.endsAt;
    });
    await this.audit.log({
      actorId,
      action: "student.paidUntil",
      entity: "User",
      entityId: userId,
      data: { from: before.toISOString(), to: endsAt.toISOString(), reason: input.reason },
    });
    return endsAt;
  }
}
