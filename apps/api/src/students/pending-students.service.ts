import { Injectable } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import type { PendingStudentsResult } from "@samarqand/shared";
import { newStudentText } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { StudentMergeService } from "./student-merge.service";
import { StudentPickService } from "./student-pick.service";

/** Bir buyruqda ko'pi bilan shuncha xabar (Telegram chatini to'ldirib yubormaslik uchun) */
const MAX_CARDS = 30;

/** Ism va telefonini kiritgan (ustozga xabar ketgan), hali qabul qilinmagan o'quvchilar */
const PENDING: Prisma.UserWhereInput = {
  role: "STUDENT",
  isBlocked: false,
  phone: { not: null },
  student: { acceptedAt: null, fullName: { not: null } },
};

/**
 * T-197: /yangi buyrug'i. T-196 tugmalaridan oldin kelgan yoki xabari yo'qolgan o'quvchilar
 * shu xodimga eng eskisidan boshlab, har biri guruh tugmalari bilan qayta yuboriladi.
 */
@Injectable()
export class PendingStudentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
    private readonly picker: StudentPickService,
    private readonly merger: StudentMergeService,
  ) {}

  async send(telegramId: number): Promise<PendingStudentsResult> {
    const actorId = await this.picker.staffId(telegramId);
    if (!actorId) return { status: "forbidden" };
    const [rows, total, groups] = await Promise.all([
      this.prisma.user.findMany({
        where: PENDING,
        orderBy: { createdAt: "asc" },
        take: MAX_CARDS,
        select: { id: true, phone: true, student: { select: { fullName: true } } },
      }),
      this.prisma.user.count({ where: PENDING }),
      this.picker.groups(),
    ]);
    const panel = this.notify.adminButton("Panelni ochish", "students");
    for (const r of rows) {
      const name = r.student?.fullName ?? "";
      const similar = await this.merger.candidates(name);
      await this.notify.toUser(actorId, newStudentText(name, r.phone ?? "", similar), panel, [
        ...this.merger.buttons(r.id, similar),
        ...(await this.picker.choices(r.id, groups)),
      ]);
    }
    return { status: "ok", sent: rows.length, total };
  }
}
