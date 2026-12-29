import { Injectable, NotFoundException } from "@nestjs/common";
import type { OfflineRankingRow } from "@samarqand/shared";
import { AuditService } from "../audit/audit.service";
import { personName, PERSON_SELECT } from "../common/person";
import {
  offlineParentReport,
  offlineParentRetracted,
  offlineResultRetracted,
  offlineResultText,
} from "../notify/messages";
import { isProvisional } from "./offline-views";
import { previousResult } from "./previous-result";
import { NotifyService } from "../notify/notify.service";
import { PrismaService } from "../prisma/prisma.service";

const r1 = (x: number) => Math.round(x * 10) / 10;
const DAY = 86_400_000;

/** Offline testlar bo'yicha reyting va natija xabarlari (T-181) */
@Injectable()
export class OfflineRankingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notify: NotifyService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Moslangan o'quvchilar: o'rtacha natija foizi (ball / eng ko'p ball) bo'yicha; days = 0 bo'lsa hammasi.
   * T-310: testlar oddiy yoki Rasch bilan hisoblangan bo'lishi mumkin, foiz ikkalasini solishtiradi
   */
  async ranking(days: number, now = new Date()): Promise<OfflineRankingRow[]> {
    const since = days > 0 ? new Date(now.getTime() - days * DAY) : undefined;
    const rows = await this.prisma.offlineResult.findMany({
      where: { userId: { not: null }, offlineTest: since ? { date: { gte: since } } : {} },
      orderBy: [{ offlineTest: { date: "asc" } }, { offlineTest: { createdAt: "asc" } }],
      select: {
        userId: true,
        score: true,
        offlineTest: { select: { scaleMax: true } },
        user: {
          select: {
            ...PERSON_SELECT,
            student: { select: { fullName: true, group: { select: { name: true } } } },
          },
        },
      },
    });
    const by = new Map<string, OfflineRankingRow & { sum: number }>();
    for (const r of rows) {
      if (!r.userId || !r.user) continue;
      const cur = by.get(r.userId) ?? {
        userId: r.userId,
        name: personName(r.user),
        groupName: r.user.student?.group?.name ?? null,
        tests: 0,
        avgResult: 0,
        bestResult: 0,
        lastResult: 0,
        sum: 0,
      };
      const pct = r.offlineTest.scaleMax > 0 ? (r.score / r.offlineTest.scaleMax) * 100 : 0;
      cur.tests++;
      cur.sum += pct;
      cur.bestResult = Math.max(cur.bestResult, r1(pct));
      cur.lastResult = r1(pct);
      by.set(r.userId, cur);
    }
    return [...by.values()]
      .map(({ sum, ...x }) => ({ ...x, avgResult: r1(sum / x.tests) }))
      .sort((a, b) => b.avgResult - a.avgResult || b.tests - a.tests);
  }

  /**
   * Hali xabar olmagan moslangan o'quvchilarga va ularning tasdiqlangan ota-onalariga.
   * T-388: `only` berilsa — faqat shu qatorlar (qayta biriktirilgan natija), boshqa kutayotganlarga tegilmaydi.
   */
  async sendNotices(
    actorId: string,
    id: string,
    only?: readonly string[],
  ): Promise<{ students: number; parents: number }> {
    const t = await this.prisma.offlineTest.findUnique({
      where: { id },
      select: {
        title: true,
        publishedAt: true,
        date: true,
        scaleMax: true,
        scoring: true,
        rasch: true,
        questionCount: true,
        results: { select: { id: true, userId: true, score: true, grade: true, notifiedAt: true } },
      },
    });
    if (!t) throw new NotFoundException("Test topilmadi");
    // T-264: avval natija ochiladi, keyin xabar boradi (xabardagi tugma ishlashi uchun)
    if (!t.publishedAt) await this.publish(actorId, id);
    const place = (score: number) => t.results.filter((x) => x.score > score).length + 1;
    const todo = t.results.filter((r) => r.userId && !r.notifiedAt && (!only || only.includes(r.id)));
    let students = 0;
    let parents = 0;
    for (const r of todo) {
      if (!r.userId) continue;
      const msg = {
        score: r.score,
        scaleMax: t.scaleMax,
        grade: r.grade,
        place: place(r.score),
        participants: t.results.length,
        approx: isProvisional(t.scoring, t.rasch, t.questionCount),
      };
      const button = this.notify.appButton("Natijani ochish", `offline/${r.id}`);
      if (await this.notify.toUser(r.userId, offlineResultText(t.title, msg), button)) students++;
      parents += await this.toParents(r.userId, t, msg, button);
    }
    const now = new Date();
    await this.prisma.offlineResult.updateMany({
      where: { id: { in: todo.map((r) => r.id) } },
      data: { notifiedAt: now },
    });
    await this.prisma.offlineTest.update({ where: { id }, data: { notifiedAt: now } });
    await this.audit.log({
      actorId,
      action: "offline.notify",
      entity: "OfflineTest",
      entityId: id,
      data: { students, parents, ...(only ? { only } : {}) },
    });
    return { students, parents };
  }

  /**
   * T-388: yuborilgan natija qayta biriktirildi — avvalgi o'quvchi va ota-onasiga tuzatish, yangisiga natija.
   * `rows` — o'zgarishdan oldingi holat (userId: avvalgi o'quvchi, notifiedAt: yuborilganmi).
   */
  async correctSent(
    actorId: string,
    id: string,
    rows: readonly { id: string; userId: string | null; notifiedAt: Date | null }[],
  ): Promise<void> {
    const sent = rows.filter((x) => x.notifiedAt);
    if (!sent.length) return;
    const t = await this.prisma.offlineTest.findUniqueOrThrow({ where: { id }, select: { title: true } });
    for (const x of sent) if (x.userId) await this.retract(t.title, x.userId);
    await this.sendNotices(
      actorId,
      id,
      sent.map((x) => x.id),
    );
  }

  /** T-388: xato biriktirilib yuborilgan natija — o'quvchi va ota-onasiga tuzatish xabari */
  private async retract(title: string, userId: string): Promise<void> {
    await this.notify.toUser(userId, offlineResultRetracted(title));
    const links = await this.prisma.parentLink.findMany({
      where: { status: "APPROVED", student: { userId } },
      select: { parentId: true, student: { select: { user: { select: PERSON_SELECT } } } },
    });
    await Promise.all(
      links.map((l) =>
        this.notify.toUser(l.parentId, offlineParentRetracted(personName(l.student.user), title)),
      ),
    );
  }

  /** T-264: natija o'quvchi va ota-onaga ochiladi; qayta bosilsa vaqt o'zgarmaydi */
  private async publish(actorId: string, id: string) {
    await this.prisma.offlineTest.updateMany({
      where: { id, publishedAt: null },
      data: { publishedAt: new Date() },
    });
    await this.audit.log({ actorId, action: "offline.publish", entity: "OfflineTest", entityId: id });
  }

  private async toParents(
    userId: string,
    test: { title: string; date: Date },
    msg: Parameters<typeof offlineParentReport>[2],
    button: ReturnType<NotifyService["appButton"]>,
  ): Promise<number> {
    const links = await this.prisma.parentLink.findMany({
      where: { status: "APPROVED", student: { userId } },
      select: { parentId: true, student: { select: { user: { select: PERSON_SELECT } } } },
    });
    if (!links.length) return 0;
    const history = { date: test.date, previous: await previousResult(this.prisma, userId, test.date) };
    const sent = await Promise.all(
      links.map((l) => {
        const text = offlineParentReport(personName(l.student.user), test.title, msg, history);
        return this.notify.toUser(l.parentId, text, button);
      }),
    );
    return sent.filter(Boolean).length;
  }
}
