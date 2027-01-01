import { Injectable } from "@nestjs/common";
import { similarNames, type StudentMergeBody, type StudentMergeResult } from "@samarqand/shared";
import { AccessService } from "../access/access.service";
import { AuditService } from "../audit/audit.service";
import { acceptedText, type SimilarManual } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { mergeManualInto } from "./student-link";
import { staffIdOf } from "./staff-id";

export type MergeCandidate = SimilarManual & { id: string; claimed?: boolean };
export type Merged = { name: string; group: string | null };

/** Qo'lda kiritilgan yozuvlardan ko'pi bilan shunchasi solishtiriladi */
const POOL = 2000;

const MANUAL_PROFILE = {
  id: true,
  fullName: true,
  accessMode: true,
  acceptedAt: true,
  acceptedById: true,
  groupId: true,
  groupJoinedAt: true,
  discountPct: true,
  discountUzs: true,
  parentCode: true,
  group: { select: { name: true } },
} as const;

/**
 * T-221, T-276 (BR-S10): botdan kelgan o'quvchining ismi ustoz qo'lda kiritgan (Telegram'siz) yozuvga
 * o'xshasa (telefon boshqa, BR-S07 bog'lamagan holat), o'xshash yozuvlar ustozga ko'rsatiladi.
 * Birlashtirishni faqat ustoz hal qiladi: botda "🔗 Shu" tugmasi yoki panelda "Shu o'quvchi".
 */
@Injectable()
export class StudentMergeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
    private readonly audit: AuditService,
    private readonly access: AccessService,
  ) {}

  /**
   * Ismi o'xshash qo'lda kiritilgan yozuvlar, eng o'xshashi birinchi (ko'pi bilan 3 ta).
   * groupId berilsa faqat shu guruhdagilar (null: guruhsizlar)
   */
  async candidates(name: string, groupId?: string | null): Promise<MergeCandidate[]> {
    const rows = await this.prisma.studentProfile.findMany({
      where: {
        fullName: { not: null },
        user: { telegramId: null, role: "STUDENT" },
        ...(groupId === undefined ? {} : { groupId }),
      },
      take: POOL,
      select: {
        fullName: true,
        user: { select: { id: true, phone: true } },
        group: { select: { name: true } },
      },
    });
    const pool = rows.map((r) => ({
      id: r.user.id,
      fullName: r.fullName ?? "",
      group: r.group?.name ?? null,
      phone: r.user.phone,
    }));
    return similarNames(name, pool);
  }

  /** T-276: panelda yangi o'quvchi kartasi uchun o'xshash yozuvlar (qabul qilinmagan Telegram'li o'quvchi) */
  async similarFor(studentId: string): Promise<MergeCandidate[]> {
    const s = await this.prisma.user.findFirst({
      where: { id: studentId, role: "STUDENT", telegramId: { not: null } },
      select: { student: { select: { fullName: true, acceptedAt: true, claimedManualId: true } } },
    });
    const name = s?.student?.fullName;
    if (!s?.student || s.student.acceptedAt) return [];
    const list = name ? await this.candidates(name) : [];
    const claimed = await this.claimed(s.student?.claimedManualId ?? null);
    return claimed ? [claimed, ...list.filter((c) => c.id !== claimed.id)].slice(0, 3) : list;
  }

  /** T-277: o'quvchi o'zi "men shuman" deb tanlagan yozuv (o'chirilgan yoki birlashgan bo'lsa null) */
  private async claimed(id: string | null): Promise<MergeCandidate | null> {
    if (!id) return null;
    const m = await this.prisma.user.findFirst({
      where: { id, telegramId: null, role: "STUDENT" },
      select: {
        id: true,
        phone: true,
        student: { select: { fullName: true, group: { select: { name: true } } } },
      },
    });
    if (!m?.student) return null;
    return {
      id: m.id,
      fullName: m.student.fullName ?? "",
      group: m.student.group?.name ?? null,
      phone: m.phone,
      claimed: true,
    };
  }

  /** T-276: ustoz panelda "Shu o'quvchi" ni bosdi. null: yozuv yoki o'quvchi topilmadi */
  byStaff(actorId: string, studentId: string, manualId: string): Promise<Merged | null> {
    return this.mergeInto(actorId, studentId, manualId);
  }

  /** Bot: "🔗 Shu" tugmasi (T-221, T-276) */
  async merge(body: StudentMergeBody): Promise<StudentMergeResult> {
    const actorId = await staffIdOf(this.prisma, body.from.id);
    if (!actorId) return { status: "forbidden" };
    const done = await this.mergeInto(actorId, body.studentId, body.manualId);
    return done ? { status: "done", ...done } : { status: "missing" };
  }

  private async mergeInto(actorId: string, studentId: string, manualId: string): Promise<Merged | null> {
    const student = await this.prisma.user.findFirst({
      where: { id: studentId, role: "STUDENT", telegramId: { not: null } },
      select: { id: true, student: { select: { acceptedAt: true } } },
    });
    if (!student) return null;
    // Yozuv tranzaksiya ichida o'qiladi: ikki xodim bir vaqtda bossa, ikkinchisi "topilmadi" oladi
    const from = await this.prisma.$transaction(async (tx) => {
      const manual = await tx.user.findFirst({
        where: { id: manualId, role: "STUDENT", telegramId: null },
        select: { student: { select: MANUAL_PROFILE } },
      });
      if (!manual?.student) return null;
      const ids = { actorId, fromUser: manualId, toUser: student.id };
      await mergeManualInto(tx, ids, manual.student);
      await tx.studentProfile.update({ where: { userId: student.id }, data: { claimedManualId: null } });
      return manual.student;
    });
    if (!from) return null;
    await this.audit.log({
      actorId,
      action: "student.merge",
      entity: "User",
      entityId: student.id,
      data: { from: manualId },
    });
    if (!student.student?.acceptedAt)
      await this.notify.toUser(
        student.id,
        acceptedText(await this.access.facts(student.id)),
        this.notify.appButton("Ilovani ochish", ""),
      );
    return { name: from.fullName ?? "", group: from.group?.name ?? null };
  }
}
