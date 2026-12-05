import { Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import type { MatchStudent, PhoneMatch } from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import {
  knownParentText,
  parentApprovedToParent,
  parentApprovedToStudent,
  parentRequestToStudent,
} from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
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
 * "Ota-onasiman": ustoz ota-ona raqami deb yozgan farzandlarga darhol tasdiqlangan ulanish (ustozning
 * o'z ma'lumoti), o'quvchi raqami bilan kiritilganlarga esa ustoz tasdig'i kutiladi (same_phone).
 */
@Injectable()
export class PhoneMatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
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
    const others = { userId: { not: userId } };
    const [self, children] = await Promise.all([
      this.prisma.studentProfile.findMany({
        where: { ...others, user: { telegramId: null, role: "STUDENT", phone: u.phone } },
        select: PROFILE,
        orderBy: { createdAt: "asc" },
      }),
      this.prisma.studentProfile.findMany({
        where: { ...others, parentPhones: { has: u.phone }, user: { role: "STUDENT" } },
        select: PROFILE,
        orderBy: { createdAt: "asc" },
      }),
    ]);
    if (!self.length && !children.length) return null;
    return { self: self.map(view), children: children.map(view) };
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

  /** "Ota-onasiman": hisob ota-onaga aylanadi va mos farzandlarga ulanadi */
  async linkParent(userId: string): Promise<void> {
    const match = await this.pending(userId);
    const known = new Set(match?.children.map((c) => c.id));
    const ids = [...new Set([...(match?.children ?? []), ...(match?.self ?? [])].map((s) => s.id))];
    const me = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { phone: true, firstName: true, lastName: true },
    });
    if (!ids.length || !me.phone) throw new NotFoundException("Mos oʻquvchi topilmadi");
    const kids = await this.prisma.studentProfile.findMany({
      where: { userId: { in: ids } },
      select: PROFILE,
    });
    const now = new Date();
    const phone = me.phone;
    await this.prisma.$transaction([
      ...kids.map((k) =>
        this.prisma.parentLink.upsert({
          where: { parentId_studentId: { parentId: userId, studentId: k.id } },
          update: {},
          create: known.has(k.userId)
            ? { parentId: userId, studentId: k.id, phone, status: "APPROVED", flags: [], reviewedAt: now }
            : { parentId: userId, studentId: k.id, phone, flags: ["same_phone"] },
        }),
      ),
      this.prisma.user.update({ where: { id: userId }, data: { role: "PARENT" } }),
    ]);
    const approved = kids.filter((k) => known.has(k.userId));
    const waiting = kids.filter((k) => !known.has(k.userId));
    await this.audit.log({
      actorId: userId,
      action: "parent.known",
      entity: "User",
      entityId: userId,
      data: { approved: approved.map((k) => k.userId), pending: waiting.map((k) => k.userId) },
    });
    await this.tell({ userId, me, phone, approved, waiting });
  }

  private async tell(p: {
    userId: string;
    me: { firstName: string; lastName: string | null };
    phone: string;
    approved: Row[];
    waiting: Row[];
  }) {
    const parent = [p.me.firstName, p.me.lastName].filter(Boolean).join(" ");
    await this.notify.toStaff(
      knownParentText({
        parent,
        phone: p.phone,
        approved: p.approved.map(nameOf),
        pending: p.waiting.map(nameOf),
      }),
      p.waiting.length ? this.notify.adminButton("Koʻrib chiqish", "parents") : undefined,
      { perm: "STUDENTS" },
    );
    if (p.approved.length)
      await this.notify.toUser(
        p.userId,
        parentApprovedToParent(p.approved.map(nameOf).join(", ")),
        this.notify.appButton("Kabinetni ochish", ""),
      );
    for (const k of p.approved) await this.notify.toUser(k.userId, parentApprovedToStudent(parent));
    for (const k of p.waiting) await this.notify.toUser(k.userId, parentRequestToStudent(parent));
  }
}
