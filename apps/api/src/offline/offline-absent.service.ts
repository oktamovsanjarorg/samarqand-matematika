import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { OfflineAbsentInput, OfflineAbsentResult, OfflineAbsentRow } from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { personName, PERSON_SELECT } from "../common/person";
import { offlineAbsentParentText } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";

const ddmmyyyy = (d: Date) => d.toISOString().slice(0, 10).split("-").reverse().join(".");

/**
 * T-283 (ustoz so'rovi 4): offline testga kelmaganlar. Testning guruhidagi o'quvchilardan natijasi
 * yo'qlari; ustoz tanlab, izoh bilan ota-onalariga ogohlantirish yuboradi. Har o'quvchiga bir marta
 */
@Injectable()
export class OfflineAbsentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
    private readonly audit: AuditService,
  ) {}

  private async test(id: string) {
    const t = await this.prisma.offlineTest.findUnique({
      where: { id },
      select: { title: true, date: true, groupIds: true, results: { select: { userId: true } } },
    });
    if (!t) throw new NotFoundException("Test topilmadi");
    return t;
  }

  /** Guruh tanlanmagan testda bo'sh ro'yxat */
  async list(id: string): Promise<OfflineAbsentRow[]> {
    const t = await this.test(id);
    if (!t.groupIds.length) return [];
    const came = t.results.map((r) => r.userId).filter((u): u is string => !!u);
    const rows = await this.prisma.user.findMany({
      where: { role: "STUDENT", id: { notIn: came }, student: { groupId: { in: t.groupIds } } },
      select: {
        ...PERSON_SELECT,
        id: true,
        student: {
          select: { fullName: true, parents: { where: { status: "APPROVED" }, select: { id: true } } },
        },
        offlineAbsences: { where: { offlineTestId: id }, select: { notifiedAt: true } },
      },
    });
    return rows
      .map((u) => ({
        userId: u.id,
        name: personName(u),
        parents: u.student?.parents.length ?? 0,
        notifiedAt: u.offlineAbsences[0]?.notifiedAt.toISOString() ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async send(actorId: string, id: string, input: OfflineAbsentInput): Promise<OfflineAbsentResult> {
    const t = await this.test(id);
    const absent = new Map((await this.list(id)).map((r) => [r.userId, r]));
    const todo = input.userIds.filter((u) => absent.get(u)?.notifiedAt === null);
    if (!todo.length)
      throw new BadRequestException("Tanlanganlarga avval yuborilgan yoki ular testga kelgan");
    let parents = 0;
    for (const userId of todo) {
      const sent = await this.toParents(userId, t.title, ddmmyyyy(t.date), input.note);
      parents += sent;
      await this.prisma.offlineAbsence.create({
        data: { offlineTestId: id, userId, note: input.note || null, parents: sent },
      });
    }
    await this.audit.log({
      actorId,
      action: "offline.absent",
      entity: "OfflineTest",
      entityId: id,
      data: { students: todo.length, parents, note: !!input.note },
    });
    return { students: todo.length, parents };
  }

  private async toParents(userId: string, title: string, date: string, note?: string): Promise<number> {
    const links = await this.prisma.parentLink.findMany({
      where: { status: "APPROVED", student: { userId } },
      select: { parentId: true, student: { select: { user: { select: PERSON_SELECT } } } },
    });
    const sent = await Promise.all(
      links.map((l) =>
        this.notify.toUser(
          l.parentId,
          offlineAbsentParentText(personName(l.student.user), title, date, note),
        ),
      ),
    );
    return sent.filter(Boolean).length;
  }
}
