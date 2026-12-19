import { Injectable } from "@nestjs/common";
import { Prisma } from "@samarqand/db";
import {
  MAX_PARENTS,
  parentApproveData,
  type ChildView,
  type ParentFlag,
  type ParentLinkBody,
  type ParentLinkResult,
  type TelegramProfile,
} from "@samarqand/shared";
import {
  knownParentNote,
  parentApprovedToStudent,
  parentRequestNote,
  parentRequestToStudent,
} from "../notify/messages";
import { isMember } from "../access/access-rules";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import type { ParentViewer } from "./approved-child";
import { ParentInviteService } from "./parent-invite.service";
import { wasUnlinked } from "./parent-role";
import { normalizePhone } from "../students/profile.service";
import { UsersService } from "../users/users.service";

const MANY_CHILDREN = 3;
const ACTIVE = { status: { in: ["PENDING", "APPROVED"] } } satisfies Prisma.ParentLinkWhereInput;
const nameOf = (u: { firstName: string; lastName: string | null }, fullName?: string | null) =>
  fullName ?? [u.firstName, u.lastName].filter(Boolean).join(" ");

/** Ota-ona ulanishi: bot tomoni (T-020b). Ustoz tasdig'i AdminParentsService'da */
@Injectable()
export class ParentLinkService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly notify: NotifyService,
    private readonly invite: ParentInviteService,
  ) {}

  /** O'quvchining ota-ona kodi: birinchi so'ralganda yaratiladi (T-231: kartadagi havola bilan bir xil) */
  async codeFor(from: TelegramProfile): Promise<{ code: string | null }> {
    const user = await this.prisma.user.findUnique({ where: { telegramId: BigInt(from.id) } });
    if (user?.role !== "STUDENT") return { code: null };
    const profile = await this.prisma.studentProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id },
      select: { id: true, acceptedAt: true, group: { select: { isActive: true } } },
    });
    // t1218: ota-ona havolasi faqat guruhdagi o'quvchiga: guruhsiz hisob ustozga ota-ona so'rovlarini yog'dirmasin
    if (!isMember({ accepted: !!profile.acceptedAt, groupActive: !!profile.group?.isActive }))
      return { code: null };
    return { code: await this.invite.ensureCode(profile.id) };
  }

  /**
   * Ota-ona havola orqali kirib, o'z raqamini ulashdi. So'rov ustoz navbatiga tushadi (PENDING).
   * Firibgarlikka qarshi: faqat o'z raqami, o'quvchi o'ziga ulana olmaydi, shubhali holatlar belgilanadi.
   */
  async link({ code, from, contact }: ParentLinkBody): Promise<ParentLinkResult> {
    const student = await this.prisma.studentProfile.findUnique({
      where: { parentCode: code },
      include: { user: true, _count: { select: { parents: { where: ACTIVE } } } },
    });
    if (!student) return { status: "invalid_code" };
    if (contact.user_id !== from.id) return { status: "not_own_contact" };
    if (student.user.telegramId === BigInt(from.id)) return { status: "self" };

    const parent = await this.users.upsertFromTelegram(from);
    const studentName = nameOf(student.user, student.fullName);
    const refusal = await this.refusal(parent, {
      id: student.id,
      name: studentName,
      active: student._count.parents,
    });
    if (refusal) return refusal;

    const phone = normalizePhone(contact.phone_number);
    // T-224: ustoz shu raqamni ota-ona raqami deb yozgan: qo'ng'iroq kerak emas, darhol tasdiqlanadi
    // T-372: ustoz ajratgan bo'lsa, yana ustoz tasdig'i kerak
    const known =
      student.parentPhones.includes(phone) && !(await wasUnlinked(this.prisma, parent.id, student.userId));
    const flags = known ? [] : await this.flags(parent.id, phone, student.user.phone);
    const approved = known ? ({ status: "APPROVED", reviewedAt: new Date() } as const) : {};
    const [created] = await this.prisma.$transaction([
      this.prisma.parentLink.create({
        data: { parentId: parent.id, studentId: student.id, phone, flags, ...approved },
      }),
      this.prisma.user.update({
        where: { id: parent.id },
        // Ilovada ishlamagan oddiy hisob ota-ona roliga o'tadi; xodimlarga tegilmaydi
        data: {
          phone,
          ...(parent.role === "STUDENT" && !flags.includes("parent_activity") ? { role: "PARENT" } : {}),
        },
      }),
    ]);
    const parentName = nameOf(parent);
    if (known) {
      await this.notify.toStaff(
        knownParentNote({ parent: parentName, phone, approved: [studentName], pending: [] }),
        undefined,
        { perm: "STUDENTS" },
      );
      await this.notify.toUser(student.userId, parentApprovedToStudent(parentName));
      return { status: "approved", studentName };
    }
    await this.notify.toStaff(
      parentRequestNote({ parent: parentName, student: studentName, phone, flags }),
      this.notify.adminButton("Koʻrib chiqish", "parents"),
      // T-305: tasdiqlash botning o'zida; rad etish sabab so'raydi, shuning uchun panelda
      { perm: "STUDENTS", choices: [[{ text: "✅ Tasdiqlash", data: parentApproveData(created.id) }]] },
    );
    await this.notify.toUser(student.userId, parentRequestToStudent(parentName));
    return { status: "created", studentName };
  }

  /** Ulanishga to'sqinlik bormi: qabul qilingan o'quvchi, oldin rad etilgan, allaqachon bor yoki limit */
  private async refusal(
    parent: { id: string; role: string },
    student: { id: string; name: string; active: number },
  ): Promise<ParentLinkResult | null> {
    const [own, existing] = await Promise.all([
      this.prisma.studentProfile.findUnique({ where: { userId: parent.id }, select: { acceptedAt: true } }),
      this.prisma.parentLink.findUnique({
        where: { parentId_studentId: { parentId: parent.id, studentId: student.id } },
        select: { status: true },
      }),
    ]);
    // Ustoz qabul qilgan o'quvchi boshqa o'quvchining ota-onasi bo'la olmaydi: hisobi ota-onaga aylanib qolmasin
    if (parent.role === "STUDENT" && own?.acceptedAt) return { status: "is_student" };
    if (existing?.status === "REJECTED") return { status: "rejected_before" };
    if (existing) return { status: "exists", studentName: student.name };
    return student.active >= MAX_PARENTS ? { status: "limit" } : null;
  }

  private async flags(parentId: string, phone: string, studentPhone: string | null): Promise<ParentFlag[]> {
    const [activity, children] = await Promise.all([
      this.prisma.topicAttempt.count({ where: { userId: parentId } }),
      this.prisma.parentLink.count({ where: { parentId, ...ACTIVE } }),
    ]);
    const flags: ParentFlag[] = [];
    if (studentPhone && normalizePhone(studentPhone) === phone) flags.push("same_phone");
    if (activity > 0) flags.push("parent_activity");
    if (children + 1 >= MANY_CHILDREN) flags.push("many_children");
    return flags;
  }

  /** Ota-onaning farzandlari: tasdiqlangan va kutilayotgan (rad etilgan ko'rsatilmaydi) */
  async children(viewer: ParentViewer): Promise<ChildView[]> {
    // T-373: xodim tanlagan o'quvchi birinchi, keyin o'z farzandlari
    const picked = viewer.child ? await this.preview(viewer.child) : [];
    const links = await this.prisma.parentLink.findMany({
      where: { parentId: viewer.sub, status: { in: ["APPROVED", "PENDING"] } },
      orderBy: { createdAt: "asc" },
      select: {
        status: true,
        student: {
          select: { id: true, fullName: true, user: { select: { firstName: true, lastName: true } } },
        },
      },
    });
    const own = links.map(({ student, status }): ChildView => ({
      studentId: student.id,
      name: nameOf(student.user, student.fullName),
      status: status === "APPROVED" ? "APPROVED" : "PENDING",
    }));
    return [...picked, ...own.filter((c) => c.studentId !== viewer.child)];
  }

  /** T-351: ustoz kartadan tanlagan o'quvchi: uning ota-onasi ko'radigan sahifa */
  private async preview(studentId: string): Promise<ChildView[]> {
    const s = await this.prisma.studentProfile.findUnique({
      where: { id: studentId },
      select: { id: true, fullName: true, user: { select: { firstName: true, lastName: true } } },
    });
    return s ? [{ studentId: s.id, name: nameOf(s.user, s.fullName), status: "APPROVED" }] : [];
  }
}
