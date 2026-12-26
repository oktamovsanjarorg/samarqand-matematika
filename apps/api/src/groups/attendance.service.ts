import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type BeforeApplicationShutdown,
} from "@nestjs/common";
import type { Prisma } from "@samarqand/db";
import {
  attendanceNotifies,
  CAME_STATUSES,
  ERROR_CODES,
  type AttendanceBody,
  type AttendanceSheet,
} from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { personName, PERSON_SELECT } from "../common/person";
import { dayOf, loadSheet, staleMarks } from "./attendance-sheet";
import { tashkentDayStart } from "../common/time";
import {
  attendanceCancelParentText,
  attendanceCancelStudentText,
  attendanceParentText,
  attendanceStudentText,
} from "../notify/attendance-messages";
import { NotifyService } from "../notify/notify.service";
import { attendanceParentCard } from "../notify/parent-cards";
import { PrismaService } from "../prisma/prisma.service";
import { trashRecord } from "../trash/trash-people";
import { attendanceTrash } from "./attendance-trash";

const human = (date: string) => date.split("-").reverse().join(".");
/** Toshkent bo'yicha bugungi sana "YYYY-MM-DD" */
export const today = (now: Date) =>
  new Date(tashkentDayStart(now).getTime() + 5 * 3600_000).toISOString().slice(0, 10);

/**
 * Bitta belgi uchun yoziladigan maydonlar. Izoh yoki uy vazifasi yuborilmasa eskisi saqlanadi;
 * kelmagan o'quvchida uy vazifasi bo'lmaydi (T-219, BR-G02)
 */
export const markData = (m: AttendanceBody["marks"][number]) => ({
  status: m.status,
  ...(m.note !== undefined ? { note: m.note } : {}),
  ...(CAME_STATUSES.includes(m.status) ? {} : { homework: null }),
  ...(CAME_STATUSES.includes(m.status) && m.homework !== undefined ? { homework: m.homework } : {}),
});

const NOTICE_SELECT = {
  id: true,
  updatedAt: true,
  userId: true,
  status: true,
  homework: true,
  note: true,
  notifiedStatus: true,
  notifiedHomework: true,
  notifiedNote: true,
} satisfies Prisma.AttendanceSelect;
type Saved = Prisma.AttendanceGetPayload<{ select: typeof NOTICE_SELECT }>;

/** T-253: oraliqda boshqa xodim o'zgartirgan: mijoz varaqni yangilab, qayta saqlaydi */
const changedElsewhere = () =>
  new ConflictException({
    code: ERROR_CODES.ATTENDANCE_CHANGED,
    message: "Bu kunni boshqa xodim oʻzgartirdi: yangilangan holatni tekshirib, qayta saqlang",
  });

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
    if (!(await this.prisma.group.count({ where: { id: groupId } })))
      throw new NotFoundException("Guruh topilmadi");
    return loadSheet(this.prisma, groupId, date);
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
    // T-245: shu kuni guruhda bo'lganlar (yoki shu kunga belgisi borlar) belgilanadi
    const before = await loadSheet(this.prisma, groupId, body.date);
    const roster = new Set(before.rows.map((r) => r.userId));
    if (userIds.some((id) => !roster.has(id)))
      throw new BadRequestException("Baʼzi oʻquvchilar bu kuni guruhda emas");
    if (staleMarks(before, body.marks)) throw changedElsewhere();
    const date = dayOf(body.date);
    await this.prisma.$transaction(
      body.marks.map((m) => {
        const data = { groupId, markedById: actorId, ...markData(m) };
        return this.prisma.attendance.upsert({
          where: { userId_groupId_date: { userId: m.userId, groupId, date } },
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
      this.enqueue(groupId, () => this.notifyChanged(group.name, { groupId, date: body.date }, userIds));
    return this.sheet(groupId, body.date);
  }

  /**
   * Belgini olib tashlash (T-243): adashib qo'yilgan kun yoki o'quvchi. Xabari ketgan bo'lsa
   * (bugun yoki kecha) o'quvchi va ota-onaga "bekor qilindi" boradi
   */
  async unmark(
    actorId: string,
    groupId: string,
    mark: { userId: string; date: string; since?: string },
    now = new Date(),
  ) {
    const { userId, date } = mark;
    const row = await this.prisma.attendance.findFirst({
      where: { groupId, userId, date: dayOf(date) },
      include: { group: { select: { name: true } } },
    });
    if (!row) throw new NotFoundException("Belgi topilmadi");
    // T-253: varaq ochilgandan keyin boshqa xodim shu belgini o'zgartirgan
    if (mark.since && row.updatedAt.toISOString() !== mark.since) throw changedElsewhere();
    const { group: _g, ...removed } = row;
    const record = await attendanceTrash(this.prisma, actorId, [removed]);
    await this.prisma.$transaction([
      trashRecord(this.prisma, record),
      this.prisma.attendance.delete({ where: { id: row.id } }),
    ]);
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

  enqueue(groupId: string, job: () => Promise<void>) {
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
  async notifyChanged(group: string, at: { groupId: string; date: string }, userIds: string[]) {
    const { groupId, date } = at;
    const saved = await this.prisma.attendance.findMany({
      where: { groupId, userId: { in: userIds }, date: dayOf(date) },
      select: NOTICE_SELECT,
    });
    await this.sendNotices(group, date, saved.filter(needsNotice));
  }

  private approvedParents(userIds: string[]) {
    return this.prisma.parentLink.findMany({
      where: { status: "APPROVED", student: { userId: { in: userIds } } },
      select: {
        parentId: true,
        student: { select: { id: true, userId: true, user: { select: PERSON_SELECT } } },
      },
    });
  }

  async sendCancel(group: string, date: string, userId: string) {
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

  /** R-12: kelmagan o'quvchiga ustozga yozish, boshqalarga davomat sahifasi */
  private studentButton(status: Saved["status"]) {
    return status === "ABSENT"
      ? this.notify.appButton("Ustozga yozish", "messages")
      : this.notify.appButton("Davomatni koʻrish", "results?tab=davomat");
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
        this.notify.toUser(r.userId, attendanceStudentText(notice), this.studentButton(r.status)),
        ...parents.map((l) =>
          // T-304: kartochka (vidjet); T-303: "Batafsil" shu farzandning davomat bo'limini ochadi
          this.notify.cardToUser(
            l.parentId,
            attendanceParentCard({ ...notice, child: personName(l.student.user) }),
            attendanceParentText({ ...notice, child: personName(l.student.user) }),
            this.notify.appButton("Davomatini koʻrish", `?child=${l.student.id}&tab=davomat`),
          ),
        ),
      ]);
      // T-253: xabar qayd etilishi belgini "o'zgartirmaydi": updatedAt saqlanadi (aks holda yolg'on 409).
      // Xabar yuborilayotganda belgi yana o'zgargan bo'lsa — yozilmaydi: aks holda yangi updatedAt eskisiga
      // qaytib, keyingi saqlash yolg'on 409 olardi; yangi belgi uchun xabar o'z saqlanishida ketadi.
      await this.prisma.attendance.updateMany({
        where: { id: r.id, updatedAt: r.updatedAt },
        data: {
          notifiedStatus: r.status,
          notifiedHomework: r.homework,
          notifiedNote: r.note,
          updatedAt: r.updatedAt,
        },
      });
    }
  }
}
