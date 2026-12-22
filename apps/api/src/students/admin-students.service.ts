import { Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import {
  discountOf,
  EXPIRING_DAYS,
  parseSearch,
  type AdminStudentPatch,
  type AdminStudentRow,
  type StudentFilter,
} from "@samarqand/shared";
import { AccessService } from "../access/access.service";
import { AuditService } from "../audit/audit.service";
import { acceptedText, accessModeText } from "../notify/messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";
import { trashRecord } from "../trash/trash-people";
import { demoteOrphanParent } from "../parents/parent-role";
import { studentSnapshot } from "../trash/trash-student";
import { isStudent, STUDENT_WHERE } from "../common/student-where";
import { MEMBER_PROFILE } from "../access/access-rules";
import { archiveOf, hideArchived } from "./archive-view";

const SELECT = {
  id: true,
  role: true,
  // T-298: ota-ona qatorida farzandlari
  children: {
    where: { status: { not: "REJECTED" } },
    orderBy: { createdAt: "asc" },
    select: { student: { select: { fullName: true } } },
  },
  firstName: true,
  lastName: true,
  username: true,
  phone: true,
  createdAt: true,
  lastSeenAt: true,
  telegramId: true,
  isBlocked: true,
  blockedReason: true,
  student: {
    select: {
      fullName: true,
      accessMode: true,
      discountPct: true,
      discountUzs: true,
      acceptedAt: true,
      groupId: true,
      parentPhones: true,
      group: { select: { name: true } },
      archivedAt: true,
      archiveReason: true,
      archivedGroup: { select: { name: true } },
      parents: {
        where: { status: { not: "REJECTED" } },
        orderBy: { createdAt: "asc" },
        select: { phone: true, status: true },
      },
    },
  },
  // Eng oxirgi tugaydigan obuna: hozirdan keyin bo'lsa faol (T-110)
  subscriptions: { orderBy: { endsAt: "desc" }, take: 1, select: { endsAt: true } },
} as const;
/** Sahifadagi "Oʻquvchilar/Ota-onalar" sonlari shu roʻyxatdan sanaladi: kesilsa sonlar yolgʻon chiqadi */
const LIST_LIMIT = 2000;
type Row = Prisma.UserGetPayload<{ select: typeof SELECT }>;

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
const activeUntil = (u: Row) => {
  const end = u.subscriptions[0]?.endsAt;
  return end && end > new Date() ? end.toISOString() : null;
};
const expiredAt = (u: Row) => {
  const end = u.subscriptions[0]?.endsAt;
  return end && end <= new Date() ? end.toISOString() : null;
};

/** Filtr sharti: "unpaid" — pullik rejimda qabul qilingan, lekin hozir faol obunasi yo'q */
export function filterWhere(filter: StudentFilter, now = new Date()): Prisma.UserWhereInput {
  // Bloklangan begona "yangi" ro'yxatida qolmaydi (T-185)
  if (filter === "new")
    return { isBlocked: false, OR: [{ student: null }, { student: { acceptedAt: null } }] };
  if (filter === "expiring") {
    const until = new Date(now.getTime() + EXPIRING_DAYS * 86_400_000);
    return {
      student: { ...MEMBER_PROFILE, accessMode: "AUTO" },
      subscriptions: { some: { endsAt: { gt: now, lte: until } }, none: { endsAt: { gt: until } } },
    };
  }
  // T-298: hozir faol obunasi bor (qabul qilingan)
  if (filter === "paid")
    return { student: { acceptedAt: { not: null } }, subscriptions: { some: { endsAt: { gt: now } } } };
  if (filter === "unpaid")
    return {
      student: { ...MEMBER_PROFILE, accessMode: "AUTO" },
      subscriptions: { none: { endsAt: { gt: new Date() } } },
    };
  if (filter === "archived") return { student: { archivedAt: { not: null } } };
  return {};
}

type Attendance30 = AdminStudentRow["attendance30"];
const NO_ATTENDANCE: Attendance30 = { present: 0, absent: 0, total: 0 };

const parentsBy = (u: Row, status: "APPROVED" | "PENDING") =>
  (u.student?.parents ?? []).filter((p) => p.status === status);

const rowRole = (u: Row): AdminStudentRow["role"] => {
  if (u.role === "PARENT") return "PARENT";
  return isStudent(u) ? "STUDENT" : "GUEST";
};

/** T-185: guruh, bloklash, kutilayotgan ota-ona va davomat */
const extras = (u: Row, att: Attendance30) => ({
  role: rowRole(u),
  children: u.children.flatMap((c) => (c.student.fullName ? [c.student.fullName] : [])),
  groupId: u.student?.groupId ?? null,
  linked: u.telegramId !== null,
  blocked: u.isBlocked,
  blockedReason: u.blockedReason,
  parentsPending: parentsBy(u, "PENDING").length,
  attendance30: att,
  archived: archiveOf(u.student),
});

const toRow = (u: Row, att = NO_ATTENDANCE): AdminStudentRow => ({
  id: u.id,
  telegramName: [u.firstName, u.lastName].filter(Boolean).join(" "),
  username: u.username,
  fullName: u.student?.fullName ?? null,
  phone: u.phone,
  accessMode: u.student?.accessMode ?? "AUTO",
  discount: discountOf(u.student),
  acceptedAt: iso(u.student?.acceptedAt),
  groupName: u.student?.group?.name ?? null,
  paidUntil: activeUntil(u),
  expiredAt: expiredAt(u),
  parentPhones: parentsBy(u, "APPROVED").map((p) => p.phone),
  notedParentPhones: u.student?.parentPhones ?? [],
  createdAt: u.createdAt.toISOString(),
  lastSeenAt: iso(u.lastSeenAt),
  ...extras(u, att),
});

export const like = (v: string) => ({ contains: v, mode: "insensitive" as const });

/** Bitta so'z (va uning apostrof variantlari) ismning, Telegram ismining yoki username'ning istalgan joyida */
export const wordWhere = (variants: string[]): Prisma.UserWhereInput => ({
  OR: variants.flatMap((v) => [
    { student: { fullName: like(v) } },
    { firstName: like(v) },
    { lastName: like(v) },
    { username: like(v) },
  ]),
});

/**
 * Qidiruv (T-246): raqam bo'lsa telefon bo'yicha; aks holda har so'z ismda bo'lishi kerak, tartib
 * muhim emas ("Aziz Karimov" "Karimov Aziz" ni topadi), apostrof yozilishi farq qilmaydi
 */
export function searchWhere(q?: string): Prisma.UserWhereInput {
  const query = parseSearch(q ?? "");
  if (!query) return {};
  if (query.kind === "phone") return { phone: { contains: query.digits } };
  return { AND: query.words.map(wordWhere) };
}

/** Guruhlar ro'yxati: "a,b,none" (t1218: bir nechta tanlash); bo'sh = hammasi */
export function parseGroups(raw?: string): string[] {
  return [
    ...new Set(
      (raw ?? "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  ].slice(0, 100);
}

/** Guruh: [] hammasi, "none" guruhsiz, aks holda guruh id lar (birortasida bo'lsa kifoya) */
export function groupWhere(groups: string[]): Prisma.UserWhereInput {
  if (!groups.length) return {};
  const ids = groups.filter((g) => g !== "none");
  const or: Prisma.UserWhereInput[] = ids.length ? [{ student: { groupId: { in: ids } } }] : [];
  // BR-S13: arxiv guruhdagi ham guruhga qo'shilmagan sanaladi
  if (ids.length < groups.length)
    or.push(
      { student: null },
      // T-406: arxivdagi hal qilingan, navbatda turmaydi
      {
        student: {
          is: { archivedAt: null, OR: [{ groupId: null }, { group: { is: { isActive: false } } }] },
        },
      },
    );
  return { OR: or };
}

/** Ustoz va yordamchi: o'quvchilar ro'yxati, qabul qilish, kirish rejimi (BR-S03) */
@Injectable()
export class AdminStudentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: AccessService,
    private readonly notify: NotifyService,
  ) {}

  /** filter "new": ustoz hali qabul qilmaganlar, "unpaid": to'lamaganlar. q: ism, username yoki telefon */
  async list(filter: StudentFilter, q?: string, groups: string[] = []): Promise<AdminStudentRow[]> {
    // T-298: "Hammasi" (guruh tanlanmagan) — o'quvchilar bilan ota-onalar ham
    // "new" — hali o'quvchi bo'lmaganlar navbati, shuning uchun mezon unga qo'llanmaydi
    const everyone = filter === "all" && !groups.length;
    let who: Prisma.UserWhereInput = STUDENT_WHERE;
    if (filter === "new") who = { role: "STUDENT" };
    if (everyone) who = { role: { in: ["STUDENT", "PARENT"] } };
    const where: Prisma.UserWhereInput = {
      AND: [who, filterWhere(filter), groupWhere(groups), searchWhere(q), hideArchived(filter, q)],
    };
    const rows = await this.prisma.user.findMany({
      where,
      select: SELECT,
      orderBy: { createdAt: "desc" },
      take: LIST_LIMIT,
    });
    const att = await this.attendance30(rows.map((r) => r.id));
    return rows.map((r) => toRow(r, att.get(r.id)));
  }

  /** Oxirgi 30 kun davomati: keldi va kechikdi "keldi", kelmadi */
  private async attendance30(userIds: string[]): Promise<Map<string, Attendance30>> {
    const since = new Date(Date.now() - 30 * 86_400_000);
    const rows = await this.prisma.attendance.groupBy({
      by: ["userId", "status"],
      where: { userId: { in: userIds }, date: { gte: since } },
      _count: { _all: true },
    });
    const out = new Map<string, Attendance30>();
    for (const r of rows) {
      const cur = out.get(r.userId) ?? { present: 0, absent: 0, total: 0 };
      const n = r._count._all;
      cur.total += n;
      if (r.status === "PRESENT" || r.status === "LATE") cur.present += n;
      if (r.status === "ABSENT") cur.absent += n;
      out.set(r.userId, cur);
    }
    return out;
  }

  /** Qabul: groupId berilsa shu guruhga qo'shiladi, null bo'lsa guruhsiz qoladi */
  async accept(actorId: string, id: string, groupId?: string | null): Promise<AdminStudentRow> {
    await this.mustStudent(id);
    if (groupId && !(await this.prisma.group.count({ where: { id: groupId, isActive: true } })))
      throw new NotFoundException("Guruh topilmadi");
    const now = new Date();
    const group = groupId === undefined ? {} : { groupId };
    await this.prisma.studentProfile.upsert({
      where: { userId: id },
      update: { acceptedAt: now, acceptedById: actorId, ...group },
      create: { userId: id, acceptedAt: now, acceptedById: actorId, ...group },
    });
    await this.audit.log({
      actorId,
      action: "student.accept",
      entity: "User",
      entityId: id,
      data: { groupId: groupId ?? null },
    });
    await this.notify.toUser(
      id,
      acceptedText(await this.access.facts(id)),
      this.notify.appButton("Ilovani ochish", ""),
    );
    return this.get(id);
  }

  async update(actorId: string, id: string, patch: AdminStudentPatch): Promise<AdminStudentRow> {
    await this.mustStudent(id);
    const before = (await this.access.facts(id)).mode;
    await this.prisma.studentProfile.upsert({
      where: { userId: id },
      update: patch,
      create: { userId: id, ...patch },
    });
    // Ism shaxsiy ma'lumot: auditga faqat o'zgargan maydon nomi va kirish rejimi yoziladi
    await this.audit.log({
      actorId,
      action: "student.update",
      entity: "User",
      entityId: id,
      data: { fields: Object.keys(patch), ...(patch.accessMode ? { accessMode: patch.accessMode } : {}) },
    });
    const text =
      patch.accessMode && patch.accessMode !== before ? accessModeText[patch.accessMode] : undefined;
    if (text) await this.notify.toUser(id, text);
    return this.get(id);
  }

  /** Bloklash: ilovaga va botga kira olmaydi (AuthGuard). Sabab faqat ustozga ko'rinadi */
  async block(actorId: string, id: string, blocked: boolean, reason?: string | null) {
    await this.mustStudent(id);
    await this.prisma.user.update({
      where: { id },
      data: { isBlocked: blocked, blockedReason: blocked ? (reason ?? null) : null },
    });
    await this.audit.log({
      actorId,
      action: blocked ? "student.block" : "student.unblock",
      entity: "User",
      entityId: id,
    });
    return this.get(id);
  }

  /**
   * O'quvchini o'chirish (BR-S08, faqat ustoz): begona, qo'lda kiritilgan yoki qabul qilingan.
   * T-262: urinishlar, to'lovlar, obuna, davomat va ota-ona ulanishlari bilan birga axlat qutisiga tushadi,
   * TRASH_DAYS kun ichida tiklanadi; offline natija shu vaqtda ismsiz turadi.
   */
  async remove(actorId: string, id: string) {
    await this.mustStudent(id);
    await this.prisma.$transaction(async (tx) => {
      const snap = await studentSnapshot(tx, id);
      if (!snap) return;
      const title = snap.student?.fullName ?? [snap.firstName, snap.lastName].filter(Boolean).join(" ");
      await trashRecord(tx, { actorId, entity: "Student", entityId: id, title, data: snap });
      await tx.user.delete({ where: { id } });
      // T-372: yagona farzandi o'chgan ota-ona bo'sh kabinetda qolmaydi
      for (const l of snap.student?.parents ?? []) await demoteOrphanParent(tx, l.parentId);
    });
    await this.audit.log({ actorId, action: "student.delete", entity: "User", entityId: id });
  }

  async get(id: string): Promise<AdminStudentRow> {
    await this.mustStudent(id);
    const u = await this.prisma.user.findUniqueOrThrow({ where: { id }, select: SELECT });
    return toRow(u, (await this.attendance30([id])).get(id));
  }

  private async mustStudent(id: string) {
    if (!(await this.prisma.user.count({ where: { id, role: "STUDENT" } })))
      throw new NotFoundException("Oʻquvchi topilmadi");
  }
}
