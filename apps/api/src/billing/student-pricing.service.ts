import { Injectable, NotFoundException } from "@nestjs/common";
import type { StudentPricingInput } from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { accessModeText } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";

/**
 * O'quvchining to'lov rejimi (T-398, BR-B12): bepul (kirish rejimi FREE, qarzdor sanalmaydi) yoki
 * guruh narxidan chegirma. Yopilgan (CLOSED) o'quvchining rejimi bu yerda o'zgarmaydi.
 */
@Injectable()
export class StudentPricingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notify: NotifyService,
  ) {}

  async set(actorId: string, userId: string, input: StudentPricingInput): Promise<void> {
    const profile = await this.prisma.studentProfile.findFirst({
      where: { userId, acceptedAt: { not: null }, user: { role: "STUDENT" } },
      select: { accessMode: true },
    });
    if (!profile) throw new NotFoundException("Oʻquvchi topilmadi");
    const before = profile.accessMode;
    const accessMode = input.free ? "FREE" : before === "FREE" ? "AUTO" : before;
    const discount = input.free
      ? { discountPct: null, discountUzs: null }
      : { discountPct: input.discountPct, discountUzs: input.discountUzs };
    await this.prisma.studentProfile.update({ where: { userId }, data: { accessMode, ...discount } });
    await this.audit.log({
      actorId,
      action: "student.pricing",
      entity: "User",
      entityId: userId,
      data: { accessMode, ...discount },
    });
    const text = accessMode !== before ? accessModeText[accessMode] : undefined;
    if (text) await this.notify.toUser(userId, text);
  }
}
