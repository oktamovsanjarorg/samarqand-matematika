import { Injectable } from "@nestjs/common";
import {
  CHILD_HISTORY_MONTHS,
  CHILD_PROGRESS_MONTHS,
  CHILD_PROGRESS_WEEKS,
  percentOf,
  type ChildDayMark,
  type ChildProgress,
  type ChildResultRow,
} from "@samarqand/shared";
import { mockHistory } from "../mock/mock-history";
import { MyOfflineService } from "../offline/my-offline.service";
import { PrismaService } from "../prisma/prisma.service";
import { dayKey } from "../progress/progress-calc";
import { quickHistory } from "../quick/quick-history";
import { monthRange, weekStarts } from "../stats/stats-calc";
import { StatsService } from "../topic-tests/stats.service";
import { weeklyHistory } from "../weekly/weekly-history";
import { approvedChild, type ParentViewer } from "./approved-child";
import { monthsBetween, monthStarts, periodsOf, totalOf } from "./child-progress-calc";

/** Bir turdagi natijalar chegarasi: butun davrda (T-355) bundan ko'p bo'lmaydi */
const TAKE = 300;
/** Platformadan oldingi kun: butun davr birinchi yozuvdan boshlanadi */
const EVER = "2020-01-01";
export type Child = { userId: string; createdAt: Date };

/** Ota-ona: farzandning haftalik va oylik o'sishi (T-350, BR-PA02). Faqat e'lon qilingan natijalar */
@Injectable()
export class ChildProgressService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stats: StatsService,
    private readonly offline: MyOfflineService,
  ) {}

  async get(viewer: ParentViewer, studentId: string, now = new Date()): Promise<ChildProgress> {
    return this.forChild(await approvedChild(this.prisma, viewer, studentId), now);
  }

  /** Ruxsat tekshirilgan farzand: kabinet va haftalik hisobot (T-355) bitta hisobdan foydalanadi */
  async forChild(child: Child, now: Date): Promise<ChildProgress> {
    const today = dayKey(now);
    const [results, marks] = await Promise.all([this.results(child, EVER, now), this.marks(child, EVER)]);
    const begin = [dayKey(child.createdAt), marks[0]?.date, results.at(-1)?.date]
      .filter((d) => d !== undefined)
      .reduce((a, b) => (b < a ? b : a), today);
    const months = monthStarts(today, CHILD_PROGRESS_MONTHS);
    const history = monthStarts(today, Math.min(monthsBetween(begin, today), CHILD_HISTORY_MONTHS));
    const weeks = weekStarts(now, CHILD_PROGRESS_WEEKS).map(dayKey);
    return {
      weeks: periodsOf(weeks, results, marks),
      months: periodsOf(months, results, marks),
      total: totalOf(begin, results, marks),
      history: periodsOf(history, results, marks),
      days: marks,
      results,
    };
  }

  private async marks(child: Child, first: string): Promise<ChildDayMark[]> {
    const rows = await this.prisma.attendance.findMany({
      where: { userId: child.userId, date: { gte: new Date(first) } },
      orderBy: { date: "asc" },
      select: { date: true, status: true, homework: true, notifiedNote: true },
    });
    return rows.map((r) => ({
      date: r.date.toISOString().slice(0, 10),
      status: r.status,
      homework: r.homework,
      note: r.notifiedNote,
    }));
  }

  /** Hamma turdagi natijalar bitta ro'yxatda, yangisi birinchi */
  private async results(child: Child, first: string, now: Date): Promise<ChildResultRow[]> {
    const { userId, createdAt } = child;
    const since = monthRange(first.slice(0, 7)).from;
    const opts = { now, take: TAKE };
    const [topic, quick, weekly, mocks, offline] = await Promise.all([
      this.stats.submitted(userId, since),
      quickHistory(this.prisma, userId, { ...opts, since }),
      weeklyHistory(this.prisma, userId, createdAt > since ? createdAt : since, opts),
      mockHistory(this.prisma, userId, opts),
      this.offline.list(userId, new Date(first)),
    ]);
    const row = (
      kind: ChildResultRow["kind"],
      r: { id: string; title: string; date: string; score: number; max: number; missed?: boolean },
    ): ChildResultRow => ({
      key: `${kind}-${r.id}`,
      kind,
      title: r.title,
      date: r.date,
      score: r.score,
      max: r.max,
      percent: r.missed ? null : percentOf(r.score, r.max),
      missed: r.missed ?? false,
    });
    const day = (iso: string) => dayKey(new Date(iso));
    return [
      ...topic.map((t) =>
        row("topic", {
          id: t.id,
          title: t.topicTitle,
          date: day(t.submittedAt),
          score: t.correct,
          max: t.checkable,
        }),
      ),
      ...quick.map((q) => row("quick", { ...q, date: day(q.submittedAt), max: q.maxScore })),
      ...weekly.map((w) =>
        row("weekly", { ...w, date: day(w.closesAt), max: w.total, missed: !w.submitted }),
      ),
      ...mocks.map((m) => row("mock", { ...m, date: day(m.closesAt), score: m.scaled, max: m.scaleMax })),
      ...offline.map((o) => ({
        ...row("offline", { ...o, max: o.scaleMax }),
        percent: Math.round(o.percent),
      })),
    ]
      .filter((r) => r.date >= first)
      .sort((a, b) => b.date.localeCompare(a.date));
  }
}
