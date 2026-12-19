import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type {
  AdminGroupDetail,
  AdminGroupRow,
  GroupBillingInput,
  GroupBillingMode,
  GroupInput,
  GroupPatch,
} from "@samarqand/shared";
import { AccessService } from "../access/access.service";
import { AuditService } from "../audit/audit.service";
import { acceptedText } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { groupSnapshot } from "../trash/trash-group";
import { trashRecord } from "../trash/trash-people";
import { fullyMarked, markedTodayCounts } from "./marked-today";
import { GROUP_MEMBER } from "../common/active-student";

const ROW_SELECT = {
  id: true,
  name: true,
  schedule: true,
  priceUzs: true,
  billingMode: true,
  billingDay: true,
  termEndsAt: true,
  isActive: true,
  _count: { select: { students: { where: GROUP_MEMBER } } },
} as const;

const toRow = (
  g: {
    id: string;
    name: string;
    schedule: string | null;
    priceUzs: number | null;
    billingMode: GroupBillingMode;
    billingDay: number | null;
    termEndsAt: Date | null;
    isActive: boolean;
    _count: { students: number };
  },
  marked: ReadonlyMap<string, number>,
): AdminGroupRow => {
  const count = marked.get(g.id) ?? 0;
  return {
    id: g.id,
    name: g.name,
    schedule: g.schedule,
    priceUzs: g.priceUzs,
    billing: {
      mode: g.billingMode,
      billingDay: g.billingDay,
      termEndsAt: g.termEndsAt?.toISOString().slice(0, 10) ?? null,
    },
    isActive: g.isActive,
    studentCount: g._count.students,
    markedTodayCount: count,
    markedToday: fullyMarked(count, g._count.students),
  };
};

/** Ustoz va yordamchi: offline guruhlar va a'zolar (T-054). O'quvchi bitta guruhda */
@Injectable()
export class GroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: AccessService,
    private readonly notify: NotifyService,
  ) {}

  /** T-217, T-253: bugun belgilangan a'zolar soni (guruh "belgilangan" = hammasi) */
  private markedToday(groupId?: string) {
    return markedTodayCounts(this.prisma, { groupId });
  }

  async list(): Promise<AdminGroupRow[]> {
    const [rows, marked] = await Promise.all([
      this.prisma.group.findMany({
        orderBy: [{ isActive: "desc" }, { name: "asc" }],
        select: ROW_SELECT,
      }),
      this.markedToday(),
    ]);
    return rows.map((g) => toRow(g, marked));
  }

  async get(id: string): Promise<AdminGroupDetail> {
    const g = await this.prisma.group.findUnique({
      where: { id },
      select: {
        ...ROW_SELECT,
        students: {
          where: GROUP_MEMBER,
          select: {
            userId: true,
            fullName: true,
            user: { select: { firstName: true, lastName: true, phone: true, telegramId: true } },
            parents: { where: { status: { not: "REJECTED" } }, select: { status: true } },
          },
        },
      },
    });
    if (!g) throw new NotFoundException("Guruh topilmadi");
    const students = g.students
      .map((s) => ({
        id: s.userId,
        name: s.fullName ?? ([s.user.firstName, s.user.lastName].filter(Boolean).join(" ") || "Oʻquvchi"),
        phone: s.user.phone,
        linked: s.user.telegramId !== null,
        parents: s.parents.filter((p) => p.status === "APPROVED").length,
        parentsPending: s.parents.filter((p) => p.status === "PENDING").length,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { ...toRow(g, await this.markedToday(id)), students };
  }

  async create(actorId: string, input: GroupInput) {
    const g = await this.prisma.group.create({
      data: { name: input.name, schedule: input.schedule ?? null },
      select: { id: true },
    });
    await this.audit.log({
      actorId,
      action: "group.create",
      entity: "Group",
      entityId: g.id,
      data: { name: input.name },
    });
    return g;
  }

  async update(actorId: string, id: string, patch: GroupPatch) {
    const { count } = await this.prisma.group.updateMany({ where: { id }, data: patch });
    if (!count) throw new NotFoundException("Guruh topilmadi");
    await this.audit.log({ actorId, action: "group.update", entity: "Group", entityId: id, data: patch });
    return this.get(id);
  }

  /** T-291: guruh oylik narxi (faqat ustoz, BR-B05); null: tarif narxi */
  async setPrice(actorId: string, id: string, priceUzs: number | null) {
    const { count } = await this.prisma.group.updateMany({ where: { id }, data: { priceUzs } });
    if (!count) throw new NotFoundException("Guruh topilmadi");
    await this.audit.log({
      actorId,
      action: "group.price",
      entity: "Group",
      entityId: id,
      data: { priceUzs },
    });
    return this.get(id);
  }

  /**
   * t1218: guruh to'lov turi (faqat ustoz, BR-B05). Faqat keyingi to'lovlarga ta'sir qiladi: mavjud obunalar
   * o'zgarmaydi. Kerak bo'lmagan maydon tozalanadi
   */
  async setBilling(actorId: string, id: string, b: GroupBillingInput) {
    const data = {
      billingMode: b.mode,
      billingDay: b.mode === "CALENDAR" ? b.billingDay : null,
      termEndsAt: b.mode === "TERM" && b.termEndsAt ? new Date(`${b.termEndsAt}T00:00:00Z`) : null,
    };
    const { count } = await this.prisma.group.updateMany({ where: { id }, data });
    if (!count) throw new NotFoundException("Guruh topilmadi");
    await this.audit.log({
      actorId,
      action: "group.billing",
      entity: "Group",
      entityId: id,
      data: {
        mode: b.mode,
        billingDay: data.billingDay,
        termEndsAt: b.mode === "TERM" ? b.termEndsAt : null,
      },
    });
    return this.get(id);
  }

  /**
   * O'quvchilarni guruhga qo'shish: boshqa guruhda bo'lsa shu guruhga o'tadi (BR-G01). T-244: guruh faol
   * bo'lishi kerak, bloklangan o'quvchi qo'shilmaydi; hali qabul qilinmagan o'quvchi shu yerda qabul
   * qilinadi va unga "qabul qilindi" xabari boradi (paneldagi "Qabul qilish" bilan bir xil)
   */
  async add(actorId: string, id: string, userIds: string[]) {
    const group = await this.prisma.group.findUnique({ where: { id }, select: { isActive: true } });
    if (!group) throw new NotFoundException("Guruh topilmadi");
    if (!group.isActive) throw new BadRequestException("Guruh nofaol: avval uni faollashtiring");
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds }, role: "STUDENT" },
      select: { id: true, isBlocked: true, student: { select: { acceptedAt: true } } },
    });
    if (users.length !== new Set(userIds).size) throw new BadRequestException("Baʼzi oʻquvchilar topilmadi");
    if (users.some((u) => u.isBlocked))
      throw new BadRequestException("Bloklangan oʻquvchini guruhga qoʻshib boʻlmaydi");
    const fresh = new Set(users.filter((u) => !u.student?.acceptedAt).map((u) => u.id));
    const accept = { acceptedAt: new Date(), acceptedById: actorId };
    await this.prisma.$transaction(
      users.map(({ id: userId }) =>
        this.prisma.studentProfile.upsert({
          where: { userId },
          update: { groupId: id, ...(fresh.has(userId) ? accept : {}) },
          create: { userId, groupId: id, ...accept },
        }),
      ),
    );
    await this.audit.log({
      actorId,
      action: "group.add",
      entity: "Group",
      entityId: id,
      data: { userIds, accepted: [...fresh] },
    });
    for (const userId of fresh)
      await this.notify.toUser(
        userId,
        acceptedText(await this.access.facts(userId)),
        this.notify.appButton("Ilovani ochish", ""),
      );
    return this.get(id);
  }

  async remove(actorId: string, id: string, userId: string) {
    const { count } = await this.prisma.studentProfile.updateMany({
      where: { userId, groupId: id },
      data: { groupId: null },
    });
    if (!count) throw new NotFoundException("Oʻquvchi bu guruhda emas");
    await this.audit.log({
      actorId,
      action: "group.remove",
      entity: "Group",
      entityId: id,
      data: { userId },
    });
    return this.get(id);
  }

  /**
   * Guruhni o'chirish (T-188, T-261): o'quvchilar guruhsiz qoladi, offline testlar guruh nomisiz
   * saqlanadi. Guruh a'zolari va davomati bilan axlat qutisiga tushadi, 30 kun ichida tiklanadi (BR-C06).
   */
  async destroy(actorId: string, id: string) {
    const snap = await this.prisma.$transaction(async (tx) => {
      const s = await groupSnapshot(tx, id);
      if (!s) throw new NotFoundException("Guruh topilmadi");
      const title = s.group.name;
      await trashRecord(tx, { actorId, entity: "Group", entityId: id, title, data: s });
      await tx.group.delete({ where: { id } });
      return s;
    });
    await this.audit.log({
      actorId,
      action: "group.delete",
      entity: "Group",
      entityId: id,
      data: { name: snap.group.name, students: snap.members.length, attendance: snap.attendance.length },
    });
  }
}
