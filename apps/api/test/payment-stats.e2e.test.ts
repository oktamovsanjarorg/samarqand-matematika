import type { PaymentStats } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FULL_ASSISTANT } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId = "";
let groupId = "";
const at = (iso: string) => new Date(iso);
const DAY = 86_400_000;

beforeAll(async () => {
  f = await weeklyFixture();
  planId = (
    await f.prisma.plan.create({ data: { name: "Statistika tarifi", priceUzs: 100_000, durationDays: 30 } })
  ).id;
  groupId = (await f.prisma.group.create({ data: { name: `Statistika guruhi ${Date.now()}` } })).id;
});
afterAll(async () => {
  await f.prisma.payment.deleteMany({ where: { planId } });
  await f.prisma.subscription.deleteMany({ where: { planId } });
  await f.prisma.plan.delete({ where: { id: planId } });
  await f.cleanup();
  await f.prisma.group.delete({ where: { id: groupId } });
});

/** Qabul qilingan, kirishi AUTO, guruhdagi o'quvchi ("To'lamagan" filtri hisoblaydiganlar) */
async function accepted(inGroup = true) {
  const s = await f.student(false);
  const data = { accessMode: "AUTO" as const, acceptedAt: new Date(), groupId: inGroup ? groupId : null };
  await f.prisma.studentProfile.upsert({
    where: { userId: s.id },
    update: data,
    create: { userId: s.id, ...data },
  });
  return s;
}

type Status = "APPROVED" | "REJECTED" | "PENDING";
/** times: [yuborilgan, tekshirilgan?] */
const pay = (userId: string, amountUzs: number, status: Status, [createdAt, reviewedAt]: [string, string?]) =>
  f.prisma.payment.create({
    data: {
      userId,
      planId,
      amountUzs,
      status,
      createdAt: at(createdAt),
      reviewedAt: reviewedAt ? at(reviewedAt) : null,
    },
  });
const sub = (userId: string, startsAt: Date, endsAt: Date) =>
  f.prisma.subscription.create({ data: { userId, planId, startsAt, endsAt } });
const stats = async (month?: string) =>
  (
    await f.call("GET", `/admin/stats/payments${month ? `?month=${month}` : ""}`, f.teacher)
  ).json() as PaymentStats;

describe("To'lov statistikasi (T-211, BR-B05)", () => {
  it("2019-iyun: 6 oy tushumi Toshkent oyi bo'yicha, birinchi/uzaytirgan, cheklar, uzaytirmaganlar", async () => {
    const [s1, s2, s3] = [await accepted(), await accepted(), await accepted()];
    const staff = await accepted();
    await f.prisma.user.update({ where: { id: staff.id }, data: FULL_ASSISTANT });
    // s1: aprelda to'lagan, iyunda uzaytirgan; obunasi iyunda tugagan
    await pay(s1.id, 100_000, "APPROVED", ["2019-04-10T09:00:00Z", "2019-04-10T10:00:00Z"]);
    await pay(s1.id, 120_000, "APPROVED", ["2019-06-05T09:00:00Z", "2019-06-05T10:00:00Z"]);
    await sub(s1.id, at("2019-05-21T10:00:00Z"), at("2019-06-20T10:00:00Z"));
    // s2: birinchi to'lovi 1-iyun 00:30 Toshkent (31-may UTC) va yana bittasi; obunasi iyuldan keyin tugaydi
    await pay(s2.id, 100_000, "APPROVED", ["2019-05-31T19:10:00Z", "2019-05-31T19:30:00Z"]);
    await pay(s2.id, 100_000, "APPROVED", ["2019-06-10T09:00:00Z", "2019-06-10T10:00:00Z"]);
    await sub(s2.id, at("2019-06-01T10:00:00Z"), at("2019-07-25T10:00:00Z"));
    // s3: mayda to'lagan; iyunda rad etilgan va kutilayotgan chek; iyunda tugagan obunasidan keyin yana bor
    await pay(s3.id, 80_000, "APPROVED", ["2019-05-15T09:00:00Z", "2019-05-15T10:00:00Z"]);
    await pay(s3.id, 100_000, "REJECTED", ["2019-06-02T09:00:00Z", "2019-06-02T10:00:00Z"]);
    await pay(s3.id, 100_000, "PENDING", ["2019-06-20T09:00:00Z"]);
    await sub(s3.id, at("2019-05-15T10:00:00Z"), at("2019-06-14T10:00:00Z"));
    await sub(s3.id, at("2019-07-01T10:00:00Z"), at("2019-08-01T10:00:00Z"));
    // Xodimning iyunda tugagan obunasi "uzaytirmagan" ga kirmaydi
    await sub(staff.id, at("2019-05-25T10:00:00Z"), at("2019-06-25T10:00:00Z"));

    const s = await stats("2019-06");
    expect(s.month).toBe("2019-06");
    expect(s.months).toEqual([
      { month: "2019-01", sumUzs: 0, count: 0 },
      { month: "2019-02", sumUzs: 0, count: 0 },
      { month: "2019-03", sumUzs: 0, count: 0 },
      { month: "2019-04", sumUzs: 100_000, count: 1 },
      { month: "2019-05", sumUzs: 80_000, count: 1 },
      { month: "2019-06", sumUzs: 320_000, count: 3 },
    ]);
    expect(s.payers).toEqual({ first: 1, renewed: 1 });
    expect(s.receipts).toEqual({ approved: 3, rejected: 1, pending: 1 });
    expect(s.lapsed).toBe(1);
  });

  it("hozirgi holat: faol obunali, to'lamagan va tugayotganlar (faqat guruhdagilar); shu oy tushumi", async () => {
    const before = await stats();
    const now = Date.now();
    await accepted(false); // guruhsiz: sanalmaydi
    await accepted();
    const paying = await accepted();
    await sub(paying.id, new Date(now - DAY), new Date(now + 30 * DAY));
    const expiring = await accepted();
    await sub(expiring.id, new Date(now - 27 * DAY), new Date(now + 3 * DAY));
    const iso = (ms: number) => new Date(ms).toISOString();
    await pay(paying.id, 150_000, "APPROVED", [iso(now - 60_000), iso(now)]);

    const after = await stats();
    expect(after.now.accepted - before.now.accepted).toBe(3);
    expect(after.now.paying - before.now.paying).toBe(2);
    expect(after.now.unpaid - before.now.unpaid).toBe(1);
    expect(after.now.expiring - before.now.expiring).toBe(1);
    expect(after.now.paying + after.now.unpaid).toBe(after.now.accepted);
    expect((after.months.at(-1)?.sumUzs ?? 0) - (before.months.at(-1)?.sumUzs ?? 0)).toBe(150_000);
    expect(after.months).toHaveLength(6);
  });

  it("T-290: guruhlar bo'yicha a'zolar, to'laganlar, to'lamaganlar va shu oy tushumi; qarzdori ko'p birinchi", async () => {
    const now = Date.now();
    const name = `Toʻlov guruhi ${now}`;
    const g = await f.prisma.group.create({ data: { name } });
    try {
      const [a, b, c] = [await accepted(), await accepted(), await accepted()];
      await f.prisma.studentProfile.updateMany({
        where: { userId: { in: [a.id, b.id, c.id] } },
        data: { groupId: g.id },
      });
      await sub(a.id, new Date(now - DAY), new Date(now + 30 * DAY));
      const iso = (ms: number) => new Date(ms).toISOString();
      await pay(a.id, 200_000, "APPROVED", [iso(now - 60_000), iso(now)]);
      const s = await stats();
      expect(s.groups.find((x) => x.id === g.id)).toEqual({
        id: g.id,
        name,
        members: 3,
        paying: 1,
        unpaid: 2,
        incomeUzs: 200_000,
      });
      const order = s.groups.map((x) => x.unpaid);
      expect(order).toEqual([...order].sort((x, y) => y - x));
    } finally {
      await f.prisma.group.delete({ where: { id: g.id } });
    }
  });

  it("ruxsat: faqat ustoz; yordamchiga va o'quvchiga 403, tokensiz 401, noto'g'ri oy 400", async () => {
    const helper = await f.student(false);
    await f.prisma.user.update({ where: { id: helper.id }, data: FULL_ASSISTANT });
    expect((await f.call("GET", "/admin/stats/payments", helper.headers)).statusCode).toBe(403);
    expect((await f.call("GET", "/admin/stats/payments", (await f.student()).headers)).statusCode).toBe(403);
    expect((await f.call("GET", "/admin/stats/payments", {})).statusCode).toBe(401);
    expect((await f.call("GET", "/admin/stats/payments?month=2019-13", f.teacher)).statusCode).toBe(400);
    // Yordamchiga o'qish statistikasi ochiqligicha qoladi (T-162)
    expect((await f.call("GET", "/admin/stats", helper.headers)).statusCode).toBe(200);
  });
});
