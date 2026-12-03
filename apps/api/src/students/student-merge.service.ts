import { Injectable } from "@nestjs/common";
import { similarNames, type StudentMergeBody, type StudentMergeResult } from "@samarqand/shared";
import { AccessService } from "../access/access.service";
import { AuditService } from "../audit/audit.service";
import { acceptedText, type SimilarManual } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { mergeManualInto } from "./student-link";
import { staffIdOf } from "./staff-id";

export type MergeCandidate = SimilarManual & { id: string };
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
  parentCode: true,
  group: { select: { name: true } },
} as const;

/**
 * T-221, T-251 (BR-S10): botdan kelgan o'quvchining ismi ustoz qo'lda kiritgan (Telegram'siz) yozuvga
 * o'xshasa (telefon boshqa, BR-S07 bog'lamagan holat). Ustoz guruhni tanlaganda shu guruhdagi
 * o'xshash yozuv bilan avtomatik birlashtiriladi; alohida "Birlashtirish" tugmasi yo'q.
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

  /**
   * T-251: ustoz guruhni tanladi. Shu guruhda ismi o'xshash qo'lda kiritilgan yozuv bo'lsa, o'quvchi
   * unga birlashtiriladi (ism, guruh, davomat, natijalar, ota-onalar o'tadi). Yo'q bo'lsa null:
   * oddiy qabul qilinadi.
   */
  async autoMerge(actorId: string, studentId: string, groupId: string | null): Promise<Merged | null> {
    const s = await this.prisma.user.findFirst({
      where: { id: studentId, role: "STUDENT", telegramId: { not: null } },
      select: { student: { select: { fullName: true, acceptedAt: true } } },
    });
    const name = s?.student?.fullName;
    if (!name || s.student?.acceptedAt) return null;
    const [twin] = await this.candidates(name, groupId);
    return twin ? this.mergeInto(actorId, studentId, twin.id) : null;
  }

  /** Bot: eski xabarlardagi "Birlashtirish" tugmasi (T-221) */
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
      await mergeManualInto(tx, manualId, student.id, manual.student);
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
