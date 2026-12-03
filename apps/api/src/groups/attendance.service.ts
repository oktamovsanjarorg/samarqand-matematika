import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  type BeforeApplicationShutdown,
} from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import {
  attendanceNotifies,
  CAME_STATUSES,
  type AttendanceBody,
  type AttendanceSheet,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { personName, PERSON_SELECT } from "../common/person";
import { tashkentDayStart } from "../common/time";
import {
  attendanceCancelParentText,
  attendanceCancelStudentText,
  attendanceParentText,
  attendanceStudentText,
} from "../notify/attendance-messages";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";

const dayOf = (date: string) => new Date(`${date}T00:00:00Z`);
const human = (date: string) => date.split("-").reverse().join(".");
/** Toshkent bo'yicha bugungi sana "YYYY-MM-DD" */
const today = (now: Date) =>
  new Date(tashkentDayStart(now).getTime() + 5 * 3600_000).toISOString().slice(0, 10);

/**
 * Bitta belgi uchun yoziladigan maydonlar. Izoh yoki uy vazifasi yuborilmasa eskisi saqlanadi;
 * kelmagan o'quvchida uy vazifasi bo'lmaydi (T-219, BR-G02)
 */
const markData = (m: AttendanceBody["marks"][number]) => ({
  status: m.status,
  ...(m.note !== undefined ? { note: m.note } : {}),
  ...(CAME_STATUSES.includes(m.status) ? {} : { homework: null }),
  ...(CAME_STATUSES.includes(m.status) && m.homework !== undefined ? { homework: m.homework } : {}),
});

const NOTICE_SELECT = {
  userId: true,
  status: true,
  homework: true,
  note: true,
  notifiedStatus: true,
  notifiedHomework: true,
  notifiedNote: true,
} satisfies Prisma.AttendanceSelect;
type Saved = Prisma.AttendanceGetPayload<{ select: typeof NOTICE_SELECT }>;

/** Xabar kerakmi (BR-G03): hali yuborilmagan, yoki holat, uy vazifasi yoki izoh yuborilganidan farq qiladi */
const needsNotice = (r: Saved) =>
  r.notifiedStatus === null ||
  r.status !== r.notifiedStatus ||
  r.homework !== r.notifiedHomework ||
  r.note !== r.notifiedNote;

/**
 * Davomat (T-055): guruh va kun bo'yicha belgilash. Har belgi o'quvchining o'ziga va tasdiqlangan
 * ota-onasiga boradi: holat, uy vazifasi va izoh bilan (T-223, BR-G03). T-242: faqat bugun va kechaga,
 * xabarlar fonda ketadi (saqlash ularni kutmaydi)
 */
@Injectable()
export class AttendanceService implements BeforeApplicationShutdown {
  private readonly log = new Logger("Davomat");
  /** Guruh bo'yicha xabar navbati: ketma-ket saqlashda bir belgi ikki marta xabar qilinmasin */
  private readonly queues = new Map<string, Promise<void>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notify: NotifyService,
  ) {}

  async sheet(groupId: string, date: string): Promise<AttendanceSheet> {
    const g = await this.prisma.group.findUnique({
      where: { id: groupId },
      select: { students: { select: { userId: true, user: { select: PERSON_SELECT } } } },
    });
    if (!g) throw new NotFoundException("Guruh topilmadi");
    const marks = await this.prisma.attendance.findMany({
      where: { groupId, date: dayOf(date) },
      select: { userId: true, status: true, homework: true, note: true },
    });
    const byUser = new Map(marks.map((m) => [m.userId, m]));
    const rows = g.students
      .map((s) => {
        const m = byUser.get(s.userId);
        return {
          userId: s.userId,
          name: personName(s.user),
          status: m?.status ?? null,
          homework: m?.homework ?? null,
          note: m?.note ?? null,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    return { date, rows };
  }

  async mark(
    actorId: string,
    groupId: string,
    body: AttendanceBody,
    now = new Date(),
  ): Promise<AttendanceSheet> {
    if (body.date > today(now)) throw new BadRequestException("Kelajak sanasiga davomat qoʻyilmaydi");
    const group = await this.prisma.group.findUnique({ where: { id: groupId }, select: { name: true } });
    if (!group) throw new NotFoundException("Guruh topilmadi");
    const userIds = [...new Set(body.marks.map((m) => m.userId))];
    const members = await this.prisma.studentProfile.count({ where: { userId: { in: userIds }, groupId } });
    if (members !== userIds.length) throw new BadRequestException("Baʼzi oʻquvchilar bu guruhda emas");
    const date = dayOf(body.date);
    await this.prisma.$transaction(
      body.marks.map((m) => {
        const data = { groupId, markedById: actorId, ...markData(m) };
        return this.prisma.attendance.upsert({
          where: { userId_date: { userId: m.userId, date } },
          update: data,
          create: { ...data, userId: m.userId, date },
        });
      }),
    );
    await this.audit.log({
      actorId,
      action: "attendance.mark",
      entity: "Group",
      entityId: groupId,
      data: { date: body.date, count: body.marks.length },
    });
    if (attendanceNotifies(body.date, today(now)))
      this.enqueue(groupId, () => this.notifyChanged(group.name, body.date, userIds));
    return this.sheet(groupId, body.date);
  }

  /**
   * Belgini olib tashlash (T-243): adashib qo'yilgan kun yoki o'quvchi. Xabari ketgan bo'lsa
   * (bugun yoki kecha) o'quvchi va ota-onaga "bekor qilindi" boradi
   */
  async unmark(actorId: string, groupId: string, mark: { userId: string; date: string }, now = new Date()) {
    const { userId, date } = mark;
    const row = await this.prisma.attendance.findFirst({
      where: { groupId, userId, date: dayOf(date) },
      select: { id: true, notifiedStatus: true, group: { select: { name: true } } },
    });
    if (!row) throw new NotFoundException("Belgi topilmadi");
    await this.prisma.attendance.delete({ where: { id: row.id } });
    await this.audit.log({
      actorId,
      action: "attendance.unmark",
      entity: "Group",
      entityId: groupId,
      data: { date, userId },
    });
    if (row.notifiedStatus && attendanceNotifies(date, today(now)))
      this.enqueue(groupId, () => this.sendCancel(row.group.name, date, userId));
    return this.sheet(groupId, date);
  }

  /** Navbatdagi barcha xabarlar yuborilib bo'lishini kutadi (testlar uchun ham) */
  async settled(): Promise<void> {
    await Promise.all(this.queues.values());
  }

  /** Yangilanishda (deploy) navbatdagi xabarlar yo'qolmasin: baza uzilishidan oldin yuborib bo'linadi */
  beforeApplicationShutdown() {
    return this.settled();
  }

  private enqueue(groupId: string, job: () => Promise<void>) {
    const next = (this.queues.get(groupId) ?? Promise.resolve())
      .then(job)
      .catch((e: unknown) =>
        this.log.error(`Davomat xabari yuborilmadi: ${e instanceof Error ? e.name : "xato"}`),
      );
    this.queues.set(groupId, next);
    void next.then(() => {
      if (this.queues.get(groupId) === next) this.queues.delete(groupId);
    });
  }

  /** Saqlangan holat navbat kelganda qayta o'qiladi: oldingi xabar yozib qo'ygan notified* hisobga olinadi */
  private async notifyChanged(group: string, date: string, userIds: string[]) {
    const saved = await this.prisma.attendance.findMany({
      where: { userId: { in: userIds }, date: dayOf(date) },
      select: NOTICE_SELECT,
    });
    await this.sendNotices(group, date, saved.filter(needsNotice));
  }

  private approvedParents(userIds: string[]) {
    return this.prisma.parentLink.findMany({
      where: { status: "APPROVED", student: { userId: { in: userIds } } },
      select: { parentId: true, student: { select: { userId: true, user: { select: PERSON_SELECT } } } },
    });
  }

  private async sendCancel(group: string, date: string, userId: string) {
    const notice = { group, date: human(date) };
    const parents = await this.approvedParents([userId]);
    await Promise.all([
      this.notify.toUser(userId, attendanceCancelStudentText(notice)),
      ...parents.map((l) =>
        this.notify.toUser(
          l.parentId,
          attendanceCancelParentText({ ...notice, child: personName(l.student.user) }),
        ),
      ),
    ]);
  }

  private async sendNotices(group: string, date: string, rows: Saved[]) {
    if (!rows.length) return;
    const links = await this.approvedParents(rows.map((r) => r.userId));
    for (const r of rows) {
      const notice = {
        group,
        date: human(date),
        status: r.status,
        homework: r.homework,
        note: r.note,
        correction: r.notifiedStatus !== null,
      };
      const parents = links.filter((l) => l.student.userId === r.userId);
      await Promise.all([
        this.notify.toUser(r.userId, attendanceStudentText(notice)),
        ...parents.map((l) =>
          this.notify.toUser(
            l.parentId,
            attendanceParentText({ ...notice, child: personName(l.student.user) }),
          ),
        ),
      ]);
      await this.prisma.attendance.update({
        where: { userId_date: { userId: r.userId, date: dayOf(date) } },
        data: { notifiedStatus: r.status, notifiedHomework: r.homework, notifiedNote: r.note },
      });
    }
  }
}
