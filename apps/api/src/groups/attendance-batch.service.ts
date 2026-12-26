import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import { attendanceNotifies, type AttendanceBatchBody } from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { PrismaService } from "../prisma/prisma.service";
import { dayOf, loadSheet } from "./attendance-sheet";
import { AttendanceService, markData, today } from "./attendance.service";
import { trashRecord } from "../trash/trash-people";
import { attendanceTrash } from "./attendance-trash";

type Change = AttendanceBatchBody["changes"][number];

/**
 * Oylik jadvaldan ommaviy saqlash: bir nechta katak (o'quvchi + sana) bitta so'rov va bitta tranzaksiyada.
 * Bitta katak qoidalari `AttendanceService.mark/unmark` bilan bir xil: o'sha kunda guruhda bo'lgan o'quvchi,
 * kelajak sanasiga yo'q, uy vazifasi va izoh o'zgarmaydi, xabar faqat bugun/kecha uchun (BR-G03) fonda ketadi.
 */
@Injectable()
export class AttendanceBatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly attendance: AttendanceService,
  ) {}

  async apply(actorId: string, groupId: string, body: AttendanceBatchBody, now = new Date()) {
    const group = await this.prisma.group.findUnique({ where: { id: groupId }, select: { name: true } });
    if (!group) throw new NotFoundException("Guruh topilmadi");
    const byDate = new Map<string, Change[]>();
    for (const c of body.changes) byDate.set(c.date, [...(byDate.get(c.date) ?? []), c]);
    if ([...byDate.keys()].some((d) => d > today(now)))
      throw new BadRequestException("Kelajak sanasiga davomat qoʻyilmaydi");

    const ops: Prisma.PrismaPromise<unknown>[] = [];
    const cancels: { date: string; userId: string }[] = [];
    for (const [date, list] of byDate) {
      const plan = await this.plan(actorId, groupId, date, list);
      ops.push(...plan.ops);
      cancels.push(...plan.cancels);
    }
    await this.prisma.$transaction(ops);
    await this.after({ actorId, groupId, group: group.name, now }, byDate, cancels);
    return { saved: body.changes.length };
  }

  /** Bir kun: yoziladigan va olib tashlanadigan belgilar (hali yozilmaydi) */
  private async plan(actorId: string, groupId: string, date: string, list: Change[]) {
    const sheet = await loadSheet(this.prisma, groupId, date);
    const roster = new Set(sheet.rows.map((r) => r.userId));
    const sets = list.flatMap((c) => (c.status ? [{ userId: c.userId, status: c.status }] : []));
    if (sets.some((c) => !roster.has(c.userId)))
      throw new BadRequestException("Baʼzi oʻquvchilar bu kuni guruhda emas");
    const ops: Prisma.PrismaPromise<unknown>[] = sets.map((c) => {
      const data = { groupId, markedById: actorId, ...markData(c) };
      return this.prisma.attendance.upsert({
        where: { userId_groupId_date: { userId: c.userId, groupId, date: dayOf(date) } },
        update: data,
        create: { ...data, userId: c.userId, date: dayOf(date) },
      });
    });
    const removed = list.filter((c) => !c.status).map((c) => c.userId);
    const rows = removed.length
      ? await this.prisma.attendance.findMany({
          where: { groupId, date: dayOf(date), userId: { in: removed } },
        })
      : [];
    if (rows.length)
      ops.push(
        trashRecord(this.prisma, await attendanceTrash(this.prisma, actorId, rows)),
        this.prisma.attendance.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } }),
      );
    const cancels = rows.filter((r) => r.notifiedStatus).map((r) => ({ date, userId: r.userId }));
    return { ops, cancels };
  }

  /** Audit va fondagi xabarlar (BR-G03: faqat bugun/kecha) */
  private async after(
    at: { actorId: string; groupId: string; group: string; now: Date },
    byDate: Map<string, Change[]>,
    cancels: { date: string; userId: string }[],
  ) {
    const { actorId, groupId, group, now } = at;
    const notifies = (date: string) => attendanceNotifies(date, today(now));
    for (const [date, list] of byDate) {
      await this.audit.log({
        actorId,
        action: "attendance.mark",
        entity: "Group",
        entityId: groupId,
        data: { date, count: list.length },
      });
      const ids = list.filter((c) => c.status).map((c) => c.userId);
      if (ids.length && notifies(date))
        this.attendance.enqueue(groupId, () => this.attendance.notifyChanged(group, { groupId, date }, ids));
    }
    for (const c of cancels.filter((x) => notifies(x.date)))
      this.attendance.enqueue(groupId, () => this.attendance.sendCancel(group, c.date, c.userId));
  }
}
