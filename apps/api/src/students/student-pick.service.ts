import { Injectable, NotFoundException } from "@nestjs/common";
import {
  effectivePermissions,
  newStudentPick,
  type StudentPickBody,
  type StudentPickResult,
} from "@samarqand/shared";
import type { ChoiceButton } from "../notify/telegram-transport";
import { PrismaService } from "../prisma/prisma.service";
import { AdminStudentsService } from "./admin-students.service";

/** Xabarda ko'pi bilan shuncha guruh tugmasi; qolgani panelda */
const MAX_GROUPS = 12;

type PickGroup = { id: string; name: string };

/**
 * T-196: ustoz "yangi o'quvchi" xabaridagi guruh tugmasini bosadi, o'quvchi qabul qilinib
 * shu guruhga qo'shiladi (paneldagi "Qabul qilish" bilan bir xil amal, audit va o'quvchiga xabar bilan).
 */
@Injectable()
export class StudentPickService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly students: AdminStudentsService,
  ) {}

  /** Faol guruhlar (nom bo'yicha), xabar tugmalari uchun */
  groups(): Promise<PickGroup[]> {
    return this.prisma.group.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      take: MAX_GROUPS,
      select: { id: true, name: true },
    });
  }

  /** Har guruh alohida qatorda va oxirida "onlayn, guruhsiz" */
  async choices(studentId: string, groups?: PickGroup[]): Promise<ChoiceButton[][]> {
    return [
      ...(groups ?? (await this.groups())).map((g) => [
        { text: `👥 ${g.name.slice(0, 40)}`, data: newStudentPick(studentId, g.id) },
      ]),
      [{ text: "🌐 Onlayn (guruhsiz)", data: newStudentPick(studentId, null) }],
    ];
  }

  /** Tugmani bosgan faol ustoz yoki "O'quvchilar" huquqi bor yordamchi (T-198); boshqa har kim null */
  async staffId(telegramId: number): Promise<string | null> {
    const u = await this.prisma.user.findUnique({
      where: { telegramId: BigInt(telegramId) },
      select: { id: true, role: true, isBlocked: true, permissions: true },
    });
    if (!u || u.isBlocked) return null;
    return effectivePermissions(u.role, u.permissions).includes("STUDENTS") ? u.id : null;
  }

  async pick(body: StudentPickBody): Promise<StudentPickResult> {
    const actorId = await this.staffId(body.from.id);
    if (!actorId) return { status: "forbidden" };
    const s = await this.prisma.user.findFirst({
      where: { id: body.studentId, role: "STUDENT" },
      select: {
        firstName: true,
        student: { select: { fullName: true, acceptedAt: true, group: { select: { name: true } } } },
      },
    });
    if (!s) return { status: "missing" };
    const name = s.student?.fullName ?? s.firstName;
    // Boshqa xodim allaqachon hal qilgan: guruh o'zgartirilmaydi (buni panelda qilish mumkin)
    if (s.student?.acceptedAt) return { status: "already", name, group: s.student.group?.name ?? null };
    try {
      const row = await this.students.accept(actorId, body.studentId, body.groupId);
      return { status: "done", name, group: row.groupName };
    } catch (e) {
      if (e instanceof NotFoundException) return { status: "missing" };
      throw e;
    }
  }
}
