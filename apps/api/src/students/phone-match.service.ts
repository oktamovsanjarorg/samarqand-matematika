import { Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import type { MatchStudent, PhoneMatch } from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";

const PROFILE = {
  id: true,
  userId: true,
  fullName: true,
  group: { select: { name: true } },
  user: { select: { firstName: true, lastName: true } },
} satisfies Prisma.StudentProfileSelect;
type Row = Prisma.StudentProfileGetPayload<{ select: typeof PROFILE }>;

const nameOf = (p: Row) => p.fullName ?? [p.user.firstName, p.user.lastName].filter(Boolean).join(" ");
const view = (p: Row): MatchStudent => ({ id: p.userId, name: nameOf(p), group: p.group?.name ?? null });

/** Javob kerak emas: qabul qilingan, "hech biri" degan yoki o'zi tanlab ustozni kutyapti (T-277) */
const settled = (
  st: { acceptedAt: Date | null; matchDeclinedAt: Date | null; claimedManualId: string | null } | null,
) => !!(st?.acceptedAt || st?.matchDeclinedAt || st?.claimedManualId);

/**
 * T-224 (BR-S11): ulashilgan raqam ustoz ro'yxatidagi yozuvga mos kelsa, odam o'zi tanlaydi.
 * "Men shuman": qo'lda kiritilgan yozuv Telegram'li hisobga birlashadi (BR-S07).
 * T-372: ota-ona raqami (parentPhones) bu yerda so'ralmaydi: ota-ona faqat farzandining havolasi bilan ulanadi (BR-S05).
 */
@Injectable()
export class PhoneMatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Javob kutilayotgan moslik: faqat qabul qilinmagan va "hech biri emasman" demagan o'quvchida */
  async pending(userId: string): Promise<PhoneMatch | null> {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        role: true,
        phone: true,
        student: { select: { acceptedAt: true, matchDeclinedAt: true, claimedManualId: true } },
      },
    });
    if (u?.role !== "STUDENT" || !u.phone || settled(u.student)) return null;
    const self = await this.prisma.studentProfile.findMany({
      where: { userId: { not: userId }, user: { telegramId: null, role: "STUDENT", phone: u.phone } },
      select: PROFILE,
      orderBy: { createdAt: "asc" },
    });
    return self.length ? { self: self.map(view) } : null;
  }

  /**
   * "Men shuman" (T-277): darhol birlashmaydi. Tanlov saqlanadi va ustozga ko'rsatiladi; ustoz "Ha, shu"
   * bosgandagina yozuv shu hisobga ko'chadi (BR-S10, BR-S11)
   */
  async claimSelf(userId: string, manualId: string): Promise<void> {
    const match = await this.pending(userId);
    if (!match?.self.some((s) => s.id === manualId)) throw new NotFoundException("Yozuv topilmadi");
    // Ismi hali yozilmagan bo'lsa, tanlagan yozuvdagi ism olinadi: ilova qayta so'ramaydi
    const named = match.self.find((x) => x.id === manualId)?.name;
    await this.prisma.studentProfile.updateMany({
      where: { userId, fullName: null },
      data: { fullName: named ?? null },
    });
    await this.prisma.studentProfile.update({ where: { userId }, data: { claimedManualId: manualId } });
    await this.audit.log({
      actorId: userId,
      action: "student.claim",
      entity: "User",
      entityId: userId,
      data: { manual: manualId },
    });
  }
}
