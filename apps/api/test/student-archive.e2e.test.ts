import {
  LONG_DEBT_DAYS,
  STUDYING_SNOOZE_DAYS,
  type AdminStudentRow,
  type DebtReviewRow,
} from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForecastService } from "../src/billing/forecast.service";
import { PaymentStudentsService } from "../src/billing/payment-students.service";
import { SubscriptionReminders } from "../src/billing/subscription-reminders";
import { DashboardService } from "../src/dashboard/dashboard.service";
import { PaymentStatsService } from "../src/stats/payment-stats.service";
import { AdminStudentsService } from "../src/students/admin-students.service";
import { weeklyFixture } from "./weekly-fixture";

/** T-406 (BR-B14, BR-S14): uzoq qarzdorni ko'rib chiqish, arxivlash va tiklash */
let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId: string;
let groupId: string;
const tag = `Arxiv${Date.now()}`;
const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY);
const JOINED = new Date("2026-09-05T07:00:00Z");

beforeAll(async () => {
  f = await weeklyFixture();
  planId = (await f.prisma.plan.create({ data: { name: tag, priceUzs: 200_000, durationDays: 30 } })).id;
  groupId = (await f.prisma.group.create({ data: { name: tag, priceUzs: 300_000 } })).id;
});
afterAll(async () => {
  await f.cleanup();
  await f.prisma.plan.delete({ where: { id: planId } });
  await f.prisma.group.deleteMany({ where: { name: { startsWith: tag } } });
});

/** Obunasi `days` kun oldin tugagan o'quvchi (null: hech to'lamagan) */
async function debtor(days: number | null, group = groupId) {
  const s = await f.student(false);
  await f.prisma.studentProfile.update({
    where: { userId: s.id },
    data: { fullName: `${tag} Namuna`, acceptedAt: JOINED, groupId: group },
  });
  await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { groupJoinedAt: JOINED } });
  if (days !== null) {
    const payment = await f.prisma.payment.create({
      data: { userId: s.id, planId, amountUzs: 200_000, status: "APPROVED", reviewedAt: ago(days + 30) },
    });
    await f.prisma.subscription.create({
      data: { userId: s.id, planId, paymentId: payment.id, startsAt: ago(days + 30), endsAt: ago(days) },
    });
  }
  return s;
}
const profile = (userId: string) => f.prisma.studentProfile.findUniqueOrThrow({ where: { userId } });
const review = async () =>
  (await f.call("GET", "/admin/payments/review", f.teacher)).json() as DebtReviewRow[];
const inReview = async (id: string) => (await review()).find((r) => r.id === id);
type Headers = Record<string, string>;
const archive = (userIds: string[], h: Headers = f.teacher, reason = "LEFT") =>
  f.call("POST", "/admin/students/archive", h, { userIds, reason });
const restore = (userIds: string[], h: Headers = f.teacher) =>
  f.call("POST", "/admin/students/restore", h, { userIds });
const studying = (userIds: string[], on = true, h: Headers = f.teacher) =>
  f.call("POST", "/admin/payments/review/studying", h, { userIds, studying: on });
const came = (userId: string, days: number, status: "PRESENT" | "ABSENT" | "LATE" = "PRESENT") =>
  f.prisma.attendance.create({
    data: { userId, groupId, status, date: new Date(ago(days).toISOString().slice(0, 10)) },
  });

async function counts() {
  const month = new Date().toISOString().slice(0, 7);
  const [dash, pay, forecast, unpaid] = await Promise.all([
    f.app.get(DashboardService).get(),
    f.app.get(PaymentStatsService).month(month),
    f.app.get(ForecastService).get(),
    f.app.get(PaymentStudentsService).list("unpaid"),
  ]);
  return {
    students: dash.stats.students,
    unpaid: pay.now.unpaid,
    debtUzs: forecast.unpaid.sumUzs,
    rows: unpaid.length,
  };
}

describe("uzoq qarzdorlar ro'yxati (BR-B14)", () => {
  it("BR-B14: 30 kundan oshgan chiqadi, yangi qarzdor, to'lagan va cheki tekshirilayotgan chiqmaydi", async () => {
    const old = await debtor(LONG_DEBT_DAYS + 20);
    const never = await debtor(null);
    const fresh = await debtor(LONG_DEBT_DAYS - 1);
    const paid = await debtor(-5);
    const checking = await debtor(60);
    await f.prisma.payment.create({ data: { userId: checking.id, planId, amountUzs: 1 } });
    const rows = new Map((await review()).map((r) => [r.id, r]));
    expect(rows.get(old.id)).toMatchObject({ days: LONG_DEBT_DAYS + 20, paidBefore: true, groupName: tag });
    expect(rows.get(never.id)).toMatchObject({ paidBefore: false });
    for (const s of [fresh, paid, checking]) expect(rows.has(s.id)).toBe(false);
  });

  it("BR-B14: oxirgi kelgan darsi davomatdan; kelmayotganlar birinchi", async () => {
    const gone = await debtor(40);
    const attends = await debtor(90);
    await came(gone.id, 45);
    await came(gone.id, 2, "ABSENT");
    await came(attends.id, 3, "LATE");
    await came(attends.id, 5);
    const rows = await review();
    const at = (id: string) => rows.findIndex((r) => r.id === id);
    expect(rows[at(gone.id)]).toMatchObject({ lastCame: ago(45).toISOString().slice(0, 10), came30: 0 });
    expect(rows[at(attends.id)]).toMatchObject({ lastCame: ago(3).toISOString().slice(0, 10), came30: 2 });
    expect(at(gone.id)).toBeLessThan(at(attends.id));
  });

  it("BR-B14: «Hali o'qiyapti» ko'rib chiqishdan vaqtincha chiqaradi, qarzdorlarda qoladi, qaytariladi", async () => {
    const s = await debtor(50);
    expect((await studying([s.id])).json()).toEqual({ userIds: [s.id] });
    expect(await inReview(s.id)).toBeUndefined();
    const unpaid = await f.app.get(PaymentStudentsService).list("unpaid");
    expect(unpaid.find((r) => r.id === s.id)?.followUps[0]?.kind).toBe("STUDYING");
    await studying([s.id], false);
    expect(await inReview(s.id)).toBeDefined();
    // Muddati o'tgach yana chiqadi
    await studying([s.id]);
    await f.prisma.paymentFollowUp.updateMany({
      where: { userId: s.id },
      data: { createdAt: ago(STUDYING_SNOOZE_DAYS + 1) },
    });
    expect(await inReview(s.id)).toBeDefined();
  });
});

describe("arxiv (BR-S14)", () => {
  it("BR-S14: arxivlangan qarz, eslatma va sanoqdan chiqadi; tarix saqlanadi, xabar ketmaydi, auditda bor", async () => {
    const before = await counts();
    const s = await debtor(50);
    const during = await counts();
    expect(during).toEqual({
      students: before.students + 1,
      unpaid: before.unpaid + 1,
      debtUzs: before.debtUzs + 300_000,
      rows: before.rows + 1,
    });
    const told = f.messagesTo(s.telegramId).length;

    expect((await archive([s.id], f.teacher, "FINISHED")).json()).toEqual({ userIds: [s.id] });
    expect(await counts()).toEqual(before);
    expect(await inReview(s.id)).toBeUndefined();
    const remind = await f.call("POST", "/admin/payments/remind", f.teacher, { userIds: [s.id] });
    expect(remind.json()).toMatchObject({ sent: 0, skipped: 1 });
    expect(f.messagesTo(s.telegramId)).toHaveLength(told);
    expect(await f.prisma.payment.count({ where: { userId: s.id } })).toBe(1);
    expect(await f.prisma.subscription.count({ where: { userId: s.id } })).toBe(1);

    const card = (await f.call("GET", `/admin/students/${s.id}`, f.teacher)).json();
    expect(card.student).toMatchObject({ groupId: null, archived: { reason: "FINISHED", groupName: tag } });
    expect(card.student.expiredAt).toBeTruthy();
    expect(card.payments).toHaveLength(1);
    const log = await f.prisma.auditLog.findFirst({ where: { entityId: s.id, action: "student.archive" } });
    expect(log?.data).toEqual({ reason: "FINISHED", groupId });
    // Ikkinchi marta bosilsa hech narsa o'zgarmaydi
    expect((await archive([s.id])).json()).toEqual({ userIds: [] });
    expect((await profile(s.id)).archiveReason).toBe("FINISHED");
  });

  it("BR-S14, BR-B06: arxivdagiga obuna tugashi eslatmasi bormaydi", async () => {
    const [gone, stays] = [await debtor(-1), await debtor(-1)];
    await archive([gone.id]);
    const told = f.messagesTo(gone.telegramId).length;
    const toldStays = f.messagesTo(stays.telegramId).length;
    await f.app.get(SubscriptionReminders).tick(new Date());
    expect(f.messagesTo(gone.telegramId)).toHaveLength(told);
    expect(f.messagesTo(stays.telegramId)).toHaveLength(toldStays + 1);
  });

  it("BR-S14: ro'yxatda faqat arxiv filtri va qidiruvda, «guruhga qo'shilmaganlar»da emas", async () => {
    const s = await debtor(50);
    await archive([s.id]);
    const list = f.app.get(AdminStudentsService);
    const has = (rows: AdminStudentRow[]) => rows.some((r) => r.id === s.id);
    expect(has(await list.list("archived"))).toBe(true);
    expect(has(await list.list("all", tag))).toBe(true);
    expect(has(await list.list("all"))).toBe(false);
    expect(has(await list.list("all", undefined, ["none"]))).toBe(false);
  });

  it("BR-S14: darhol qaytarilsa hammasi avvalgidek: guruh, qo'shilgan vaqti, qarzi", async () => {
    const s = await debtor(50);
    const before = await counts();
    await archive([s.id]);
    expect((await restore([s.id])).json()).toEqual({ userIds: [s.id], ungrouped: 0 });
    expect(await profile(s.id)).toMatchObject({
      groupId,
      groupJoinedAt: JOINED,
      archivedAt: null,
      archiveReason: null,
      archivedGroupId: null,
      archivedJoinedAt: null,
    });
    expect(await counts()).toEqual(before);
    expect((await inReview(s.id))?.days).toBe(50);
    expect(await f.prisma.auditLog.count({ where: { entityId: s.id, action: "student.restore" } })).toBe(1);
  });

  it("BR-S14, BR-B03: keyin tiklansa guruhga bugundan qo'shiladi, to'lasa obuna bugundan ochiladi", async () => {
    const s = await debtor(50);
    await archive([s.id]);
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { archivedAt: ago(20) } });
    await restore([s.id]);
    const p = await profile(s.id);
    expect(p.groupId).toBe(groupId);
    expect(p.groupJoinedAt?.getTime()).toBeGreaterThan(Date.now() - 60_000);
    const pay = await f.call("POST", `/admin/students/${s.id}/cash-payments`, f.teacher, { planId });
    expect(pay.statusCode).toBe(201);
    const last = await f.prisma.subscription.findFirstOrThrow({
      where: { userId: s.id },
      orderBy: { endsAt: "desc" },
    });
    expect(Math.round((last.endsAt.getTime() - Date.now()) / DAY)).toBe(30);
    expect(await inReview(s.id)).toBeUndefined();
  });

  it("BR-S14: guruhga qo'shish arxivdan chiqaradi; eski guruhi o'chgan bo'lsa guruhsiz tiklanadi", async () => {
    const a = await debtor(50);
    await archive([a.id]);
    await f.call("POST", `/admin/groups/${groupId}/students`, f.teacher, { userIds: [a.id] });
    expect(await profile(a.id)).toMatchObject({ groupId, archivedAt: null, archivedGroupId: null });

    const gone = await f.prisma.group.create({ data: { name: `${tag} ochgan` } });
    const b = await debtor(50, gone.id);
    await archive([b.id]);
    await f.prisma.group.delete({ where: { id: gone.id } });
    expect((await restore([b.id])).json()).toEqual({ userIds: [b.id], ungrouped: 1 });
    expect(await profile(b.id)).toMatchObject({ groupId: null, archivedAt: null });
  });

  it("BR-S08: arxivdagi o'quvchi o'chirilib tiklansa arxivda qoladi", async () => {
    const s = await debtor(50);
    await archive([s.id]);
    await f.call("DELETE", `/admin/students/${s.id}`, f.teacher);
    const item = await f.prisma.trashItem.findFirstOrThrow({ where: { entity: "Student", entityId: s.id } });
    expect((await f.call("POST", `/admin/trash/${item.id}/restore`, f.teacher)).statusCode).toBe(200);
    expect(await profile(s.id)).toMatchObject({ archiveReason: "LEFT", archivedGroupId: groupId });
  });

  it("ruxsat yo'q: o'quvchi va hamma huquqli yordamchi (403), kirmagan (401); bo'sh yoki noto'g'ri so'rov 400", async () => {
    const s = await debtor(50);
    const a = await f.student(false);
    const permissions = ["STUDENTS", "GROUPS", "PAYMENTS"];
    await f.call("POST", "/admin/staff", f.teacher, { userId: a.id, permissions });
    for (const [h, code] of [
      [s.headers, 403],
      [a.headers, 403],
      [{}, 401],
    ] as const) {
      expect((await archive([s.id], h)).statusCode).toBe(code);
      expect((await restore([s.id], h)).statusCode).toBe(code);
      expect((await studying([s.id], true, h)).statusCode).toBe(code);
      expect((await f.call("GET", "/admin/payments/review", h)).statusCode).toBe(code);
    }
    expect((await archive([])).statusCode).toBe(400);
    expect((await archive([s.id], f.teacher, "BOSHQA")).statusCode).toBe(400);
    expect((await profile(s.id)).archivedAt).toBeNull();
  });
});
