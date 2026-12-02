import { Injectable } from "@nestjs/common";
import {
  newStudentMerge,
  similarNames,
  type StudentMergeBody,
  type StudentMergeResult,
} from "@samarqand/shared";
import { AccessService } from "../access/access.service";
import { AuditService } from "../audit/audit.service";
import { acceptedText, type SimilarManual } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import type { ChoiceButton } from "../notify/telegram-transport";
import { PrismaService } from "../prisma/prisma.service";
import { mergeManualInto } from "./student-link";
import { StudentPickService } from "./student-pick.service";

export type MergeCandidate = SimilarManual & { id: string };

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
 * T-221 (BR-S10): botdan kelgan o'quvchining ismi ustoz qo'lda kiritgan (Telegram'siz) yozuvga
 * o'xshasa, "yangi o'quvchi" xabarida "Birlashtirish" tugmasi chiqadi. Telefon boshqa bo'lgani uchun
 * BR-S07 dagi avtomatik bog'lanish ishlamagan holat. Birlashtirishni faqat xodim tasdiqlaydi.
 */
@Injectable()
export class StudentMergeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
    private readonly audit: AuditService,
    private readonly access: AccessService,
    private readonly picker: StudentPickService,
  ) {}

  /** Ismi o'xshash qo'lda kiritilgan yozuvlar, eng o'xshashi birinchi (ko'pi bilan 3 ta) */
  async candidates(name: string): Promise<MergeCandidate[]> {
    const rows = await this.prisma.studentProfile.findMany({
      where: { fullName: { not: null }, user: { telegramId: null, role: "STUDENT" } },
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

  /** Har o'xshash yozuv uchun alohida qatorda tugma (guruh tugmalaridan oldin) */
  buttons(studentId: string, list: MergeCandidate[]): ChoiceButton[][] {
    return list.map((c) => [
      { text: `🔗 Birlashtirish: ${c.fullName.slice(0, 40)}`, data: newStudentMerge(studentId, c.id) },
    ]);
  }

  async merge(body: StudentMergeBody): Promise<StudentMergeResult> {
    const actorId = await this.picker.staffId(body.from.id);
    if (!actorId) return { status: "forbidden" };
    const student = await this.prisma.user.findFirst({
      where: { id: body.studentId, role: "STUDENT", telegramId: { not: null } },
      select: { id: true, student: { select: { acceptedAt: true } } },
    });
    if (!student) return { status: "missing" };
    // Yozuv tranzaksiya ichida o'qiladi: ikki xodim bir vaqtda bossa, ikkinchisi "topilmadi" oladi
    const from = await this.prisma.$transaction(async (tx) => {
      const manual = await tx.user.findFirst({
        where: { id: body.manualId, role: "STUDENT", telegramId: null },
        select: { student: { select: MANUAL_PROFILE } },
      });
      if (!manual?.student) return null;
      await mergeManualInto(tx, body.manualId, student.id, manual.student);
      return manual.student;
    });
    if (!from) return { status: "missing" };
    await this.audit.log({
      actorId,
      action: "student.merge",
      entity: "User",
      entityId: student.id,
      data: { from: body.manualId },
    });
    if (!student.student?.acceptedAt)
      await this.notify.toUser(
        student.id,
        acceptedText(await this.access.facts(student.id)),
        this.notify.appButton("Ilovani ochish", ""),
      );
    return { status: "done", name: from.fullName ?? "", group: from.group?.name ?? null };
  }
}
