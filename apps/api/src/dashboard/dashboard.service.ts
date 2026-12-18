import { IN_GROUP } from "../billing/in-group";
import { submittedCount } from "../weekly/submitted-count";
import { filterWhere } from "../students/admin-students.service";
import { backupStaleSince } from "./backup-status";
import { retryGrowth } from "./retry-growth";
import { Injectable } from "@nestjs/common";
import type { AdminDashboard } from "@samarqand/shared";
import { waitingThreads } from "../messages/admin-messages.service";
import { AccessService } from "../access/access.service";
import { tashkentDayStart } from "../common/time";
import { lessonsToday } from "../groups/lessons-today";
import { fullyMarked, markedTodayCounts } from "../groups/marked-today";
import { PrismaService } from "../prisma/prisma.service";
import { GROUP_MEMBERS, STUDENT_WHERE } from "../common/student-where";

const DAY = 24 * 3600_000;

/** Admin bosh sahifa (T-061): faqat sonlar, shaxsiy ma'lumotsiz */
@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  async get(now = new Date()): Promise<AdminDashboard> {
    const dayStart = tashkentDayStart(now);
    const p = this.prisma;
    const todo = await this.todo(now);
    const [
      students,
      activeToday,
      activeWeek,
      groups,
      marked,
      lastWeekly,
      parentsLinked,
      expiringSoon,
      retry,
    ] = await Promise.all([
      p.user.count({ where: STUDENT_WHERE }),
      p.user.count({ where: { ...STUDENT_WHERE, lastSeenAt: { gte: dayStart } } }),
      p.user.count({ where: { ...STUDENT_WHERE, lastSeenAt: { gte: new Date(now.getTime() - 7 * DAY) } } }),
      p.group.count({ where: { isActive: true } }),
      this.fullyMarkedGroups(now),
      this.lastWeekly(now),
      p.studentProfile.count({
        where: { user: STUDENT_WHERE, parents: { some: { status: "APPROVED" } } },
      }),
      p.user.count({ where: { role: "STUDENT", AND: [filterWhere("expiring", now), IN_GROUP] } }),
      retryGrowth(p, now),
    ]);
    return {
      todo,
      lessonsToday: (await lessonsToday(p, now)).map(({ minutes: _m, ...l }) => l),
      stats: {
        students,
        activeToday,
        activeWeek,
        groups,
        groupsMarkedToday: marked,
        lastWeekly,
        parentsLinked,
        expiringSoon,
        retries: { count: retry.retries, improved: retry.improved },
      },
    };
  }

  /** T-253: bugun hamma a'zosi belgilangan faol guruhlar soni */
  private async fullyMarkedGroups(now: Date): Promise<number> {
    const [groups, marked] = await Promise.all([
      this.prisma.group.findMany({
        where: { isActive: true },
        select: { id: true, _count: { select: { students: { where: GROUP_MEMBERS } } } },
      }),
      markedTodayCounts(this.prisma, { now }),
    ]);
    return groups.filter((g) => fullyMarked(marked.get(g.id) ?? 0, g._count.students)).length;
  }

  /** Ustozni kutayotgan ishlar (T-061) va eskirgan zaxira (T-145) */
  private async todo(now: Date): Promise<AdminDashboard["todo"]> {
    const p = this.prisma;
    const [newStudents, pendingParents, pendingPayments, unmatchedOffline, review, backup, messages] =
      await Promise.all([
        p.user.count({
          where: { role: "STUDENT", ...filterWhere("new") },
        }),
        p.parentLink.count({ where: { status: "PENDING" } }),
        p.payment.count({ where: { status: "PENDING" } }),
        p.offlineResult.count({ where: { userId: null } }),
        this.review(now),
        backupStaleSince(p, now),
        waitingThreads(p),
      ]);
    return {
      newStudents,
      pendingParents,
      pendingPayments,
      unmatchedOffline,
      review,
      messages,
      backupStaleSince: backup,
    };
  }

  /** Oxirgi yopilgan nashr qilingan haftalik test: necha o'quvchi topshirdi (xodimlarsiz, BR-W10) */
  private async lastWeekly(now: Date): Promise<AdminDashboard["stats"]["lastWeekly"]> {
    const t = await this.prisma.weeklyTest.findFirst({
      where: { isPublished: true, closesAt: { lte: now } },
      orderBy: { closesAt: "desc" },
      select: { id: true, title: true },
    });
    if (!t) return null;
    const eligible = (await this.access.fullAccessStudentIds()).length;
    // T-189: faqat shu test urinishlari sanaladi (`_count` barcha urinishlarni guruhlardi)
    return { testId: t.id, title: t.title, submitted: await submittedCount(this.prisma, t.id), eligible };
  }

  /** Yopilgan testlarda rasmli, lekin ustoz hali baholamagan javoblar */
  private async review(now: Date) {
    const rows = await this.prisma.weeklyAnswer.groupBy({
      by: ["attemptId"],
      where: {
        reviewedAt: null,
        photos: { some: {} },
        attempt: { submittedAt: { not: null }, weeklyTest: { closesAt: { lte: now } } },
      },
      _count: { _all: true },
    });
    if (!rows.length) return [];
    const attempts = await this.prisma.weeklyAttempt.findMany({
      where: { id: { in: rows.map((r) => r.attemptId) } },
      select: { id: true, weeklyTest: { select: { id: true, title: true } } },
    });
    const byTest = new Map<string, { testId: string; title: string; count: number }>();
    for (const r of rows) {
      const t = attempts.find((a) => a.id === r.attemptId)?.weeklyTest;
      if (!t) continue;
      const cur = byTest.get(t.id) ?? { testId: t.id, title: t.title, count: 0 };
      cur.count += r._count._all;
      byTest.set(t.id, cur);
    }
    return [...byTest.values()].sort((a, b) => b.count - a.count);
  }
}
