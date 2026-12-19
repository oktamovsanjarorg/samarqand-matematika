import { ForbiddenException, Injectable } from "@nestjs/common";
import {
  STAFF_ROLES,
  type MyProfile,
  type PhoneMatchAnswer,
  type RoleName,
  type UserPhoneBody,
} from "@samarqand/shared";
import { AccessService } from "../access/access.service";
import { isFullAccess, isMember } from "../access/access-rules";
import { AuditService } from "../audit/audit.service";
import { newStudentNote, studentRenamedNote } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { StudentMergeService } from "./student-merge.service";
import { PhoneMatchService } from "./phone-match.service";
import { StudentPickService } from "./student-pick.service";
import { hasPractice } from "./has-practice";

/** Telegram raqami "998901234567" yoki "+998 90..." ko'rinishida keladi: "+" va raqamlar qoladi */
export const normalizePhone = (raw: string) => `+${raw.replace(/\D/g, "")}`;

/** O'quvchining o'z profili va onboarding (T-020) */
@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly notify: NotifyService,
    private readonly match: PhoneMatchService,
    private readonly picker: StudentPickService,
    private readonly audit: AuditService,
    private readonly merger: StudentMergeService,
  ) {}

  async my(userId: string, role: RoleName): Promise<MyProfile> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { phone: true, role: true },
    });
    // Xodim va ota-onada o'quvchi profili yo'q: onboarding ham kerak emas
    const staff = STAFF_ROLES.includes(user.role);
    if (role !== "STUDENT" || staff) {
      const full = staff;
      return {
        fullName: null,
        hasPhone: !!user.phone,
        needsOnboarding: false,
        match: null,
        access: { full, accepted: full, parentApproved: full, paid: full, mode: "AUTO" },
        member: true,
        // T-351: o'quvchi ko'rinishidagi xodim hamma narsani ko'radi
        hasPractice: role === "STUDENT" && (await hasPractice(this.prisma, { userId, all: true })),
      };
    }
    const profile = await this.prisma.studentProfile.upsert({
      where: { userId },
      update: {},
      create: { userId },
      select: { fullName: true, acceptedAt: true, group: { select: { isActive: true } } },
    });
    const [facts, match] = await Promise.all([
      this.access.facts(userId),
      user.phone ? this.match.pending(userId) : null,
    ]);
    const full = isFullAccess(facts);
    const member = isMember({ accepted: !!profile.acceptedAt, groupActive: !!profile.group?.isActive });
    return {
      fullName: profile.fullName,
      hasPhone: !!user.phone,
      // T-225: raqam ro'yxatdagi yozuvga mos bo'lsa, ilova avval "Siz kimsiz?" javobini kutadi
      needsOnboarding: !profile.fullName || !user.phone || !!match,
      match,
      access: {
        full,
        accepted: facts.accepted,
        parentApproved: facts.approvedParents > 0,
        paid: facts.paid,
        mode: facts.mode,
      },
      member,
      hasPractice: member && (await hasPractice(this.prisma, { userId, full })),
    };
  }

  /**
   * BR-S01: ismni o'quvchi o'zi kiritadi va keyin ham o'zi tuzata oladi (T-379, ona tili loyihasidagidek).
   * Qabul qilingandan keyin o'zgarsa, ustozga "eski → yangi" xabari boradi: kim kimga aylanganini bilsin
   */
  async setName(userId: string, role: RoleName, fullName: string): Promise<MyProfile> {
    if (role !== "STUDENT") throw new ForbiddenException("Faqat oʻquvchi uchun");
    const p = await this.prisma.studentProfile.findUnique({
      where: { userId },
      select: { acceptedAt: true, fullName: true },
    });
    if (p?.acceptedAt) {
      if (p.fullName !== fullName) await this.renameAccepted(userId, p.fullName, fullName);
      return this.my(userId, role);
    }
    await this.prisma.studentProfile.upsert({
      where: { userId },
      update: { fullName },
      create: { userId, fullName },
    });
    // T-224: raqam endi ismdan oldin so'raladi, shuning uchun xabar ism kiritilganda ham tekshiriladi
    await this.announce(userId);
    return this.my(userId, role);
  }

  /** BR-S02: faqat o'z raqami (Telegram tasdiqlagan contact.user_id = from.id) saqlanadi */
  async savePhone({
    from,
    contact,
  }: UserPhoneBody): Promise<{ status: "saved" | "match" | "foreign" | "unknown" }> {
    if (contact.user_id !== from.id) return { status: "foreign" };
    const phone = normalizePhone(contact.phone_number);
    const res = await this.prisma.user.updateMany({
      where: { telegramId: BigInt(from.id) },
      data: { phone },
    });
    if (!res.count) return { status: "unknown" };
    const user = await this.prisma.user.findUnique({
      where: { telegramId: BigInt(from.id) },
      select: { id: true },
    });
    if (!user) return { status: "unknown" };
    // T-224: ro'yxatdagi yozuvga mos: avtomatik birlashtirilmaydi, ilovada o'zi tanlaydi (BR-S11)
    if (await this.match.pending(user.id)) return { status: "match" };
    await this.announce(user.id);
    return { status: "saved" };
  }

  /** T-224: "men shuman" yoki "hech biri emasman" */
  async answerMatch(userId: string, body: PhoneMatchAnswer): Promise<{ role: "STUDENT" }> {
    if (body.answer === "self") {
      await this.match.claimSelf(userId, body.id);
      await this.announce(userId);
    }
    if (body.answer === "none") {
      await this.prisma.studentProfile.upsert({
        where: { userId },
        update: { matchDeclinedAt: new Date() },
        create: { userId, matchDeclinedAt: new Date() },
      });
      await this.announce(userId);
    }
    return { role: "STUDENT" };
  }

  /** Ism ham, telefon ham bo'lgach ustozga bir marta xabar boradi (BR-S04) */
  private async renameAccepted(userId: string, before: string | null, after: string): Promise<void> {
    await this.prisma.studentProfile.update({ where: { userId }, data: { fullName: after } });
    // Ism shaxsiy ma'lumot: auditga faqat maydon nomi yoziladi (BR-S01)
    await this.audit.log({
      actorId: userId,
      action: "student.self_rename",
      entity: "User",
      entityId: userId,
      data: { fields: ["fullName"] },
    });
    await this.notify.toStaff(
      studentRenamedNote(before, after),
      this.notify.adminButton("Oʻquvchini ochish", `students/${userId}`),
      { perm: "STUDENTS" },
    );
  }

  private async announce(userId: string): Promise<void> {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, phone: true, student: { select: { fullName: true, acceptedAt: true } } },
    });
    const name = u?.student?.fullName;
    if (u?.role !== "STUDENT" || !u.phone || !name || u.student?.acceptedAt) return;
    if (await this.match.pending(userId)) return;
    // Faqat birinchi marta: parallel so'rovlardan bittasigina announcedAt ni o'rnatadi
    const first = await this.prisma.studentProfile.updateMany({
      where: { userId, announcedAt: null },
      data: { announcedAt: new Date() },
    });
    if (!first.count) return;
    const similar = await this.merger.similarFor(userId);
    const claimed = similar.find((s) => s.claimed);
    await this.notify.toStaff(
      newStudentNote(name, u.phone, similar, claimed?.fullName),
      this.notify.adminButton("Panelni ochish", "students"),
      {
        choices: await this.picker.choices(userId, undefined, similar),
        perm: "STUDENTS",
      },
    );
  }
}
