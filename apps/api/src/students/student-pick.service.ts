import { Injectable, NotFoundException } from "@nestjs/common";
import {
  newStudentMerge,
  newStudentPick,
  type StudentPickBody,
  type StudentPickResult,
} from "@samarqand/shared";
import type { ChoiceButton } from "../notify/telegram-transport";
import { PrismaService } from "../prisma/prisma.service";
import { AdminStudentsService } from "./admin-students.service";
import { staffIdOf } from "./staff-id";
import type { MergeCandidate } from "./student-merge.service";

/**
 * Xabarda ko'pi bilan shuncha guruh tugmasi (T-254: 12 edi, guruhlar ko'payganda oxirgilari tushib qolardi).
 * Telegram bitta xabarda 100 tagacha tugmaga ruxsat beradi; qatorda ikkitadan
 */
const MAX_GROUPS = 40;
const PER_ROW = 2;

type PickGroup = { id: string; name: string };

const rows = (buttons: ChoiceButton[]): ChoiceButton[][] =>
  Array.from({ length: Math.ceil(buttons.length / PER_ROW) }, (_, i) =>
    buttons.slice(i * PER_ROW, i * PER_ROW + PER_ROW),
  );

/**
 * T-196: ustoz "yangi o'quvchi" xabaridagi guruh tugmasini bosadi, o'quvchi qabul qilinib
 * shu guruhga qo'shiladi (paneldagi "Qabul qilish" bilan bir xil amal, audit va o'quvchiga xabar bilan).
 * T-276 (BR-S10): guruh tanlansa faqat qabul qilinadi; o'xshash yozuv bilan birlashtirishni ustoz o'zi
 * "🔗" tugmasi bilan hal qiladi (avval T-251 da o'zi birlashardi).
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

  /**
   * Avval o'xshash yozuvlar ("🔗 Shu: ism · guruh", har biri o'z qatorida, T-276), keyin guruhlar qatorda
   * ikkitadan va oxirida "Guruhsiz"
   */
  async choices(
    studentId: string,
    groups?: PickGroup[],
    similar: MergeCandidate[] = [],
  ): Promise<ChoiceButton[][]> {
    return [
      ...similar.map((m) => [
        {
          text: `🔗 Shu: ${m.fullName.slice(0, 28)} · ${(m.group ?? "guruhsiz").slice(0, 20)}`,
          data: newStudentMerge(studentId, m.id),
        },
      ]),
      ...rows(
        (groups ?? (await this.groups())).map((g) => ({
          text: `👥 ${g.name.slice(0, 30)}`,
          data: newStudentPick(studentId, g.id),
        })),
      ),
      [{ text: "👤 Guruhsiz", data: newStudentPick(studentId, null) }],
    ];
  }

  /** Tugmani bosgan faol ustoz yoki "O'quvchilar" huquqi bor yordamchi (T-198); boshqa har kim null */
  staffId(telegramId: number): Promise<string | null> {
    return staffIdOf(this.prisma, telegramId);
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
