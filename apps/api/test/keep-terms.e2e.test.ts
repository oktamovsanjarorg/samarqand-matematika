import type { CashQuote } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId = "";
const groups: string[] = [];
const manuals: string[] = [];
const DAY = 86_400_000;

beforeAll(async () => {
  f = await weeklyFixture();
  const data = { name: `Shart ${Date.now()}`, priceUzs: 300_000, durationDays: 30 };
  planId = (await f.prisma.plan.create({ data })).id;
});
afterAll(async () => {
  await f.prisma.user.deleteMany({ where: { id: { in: manuals } } });
  await f.prisma.group.deleteMany({ where: { id: { in: groups } } });
  await f.prisma.plan.delete({ where: { id: planId } });
  await f.cleanup();
});

const profile = (userId: string) => f.prisma.studentProfile.findUniqueOrThrow({ where: { userId } });
const joined = (userId: string, groupJoinedAt: Date | null) =>
  f.prisma.studentProfile.update({ where: { userId }, data: { groupJoinedAt } });

/** Har oyning 28-sanasigacha to'lanadigan guruh va unda 50 kundan beri o'qiyotgan qo'lda yozuv */
async function setup() {
  const data = {
    name: `Shart ${Date.now()}`,
    priceUzs: 300_000,
    billingMode: "CALENDAR",
    billingDay: 28,
  } as const;
  const g = (await f.prisma.group.create({ data })).id;
  groups.push(g);
  const student = { create: { fullName: "Qoʻlda Yozuv", groupId: g, acceptedAt: new Date() } };
  const { id } = await f.prisma.user.create({ data: { firstName: "Qoʻlda", student } });
  manuals.push(id);
  const since = new Date(Date.now() - 50 * DAY);
  await joined(id, since);
  return { g, id, since };
}
const quote = async (id: string) =>
  (await f.call("GET", `/admin/students/${id}/cash-quote?planId=${planId}`, f.teacher)).json<CashQuote>();
const merge = async (id: string, manualId: string) =>
  expect((await f.call("POST", `/admin/students/${id}/merge`, f.teacher, { manualId })).statusCode).toBe(200);

describe("birlashtirishda to'lov shartlari saqlanadi (T-414)", () => {
  it("BR-B12, BR-B13: chegirma va guruhga qo'shilgan kun ko'chadi, hisoblangan summa o'zgarmaydi", async () => {
    const { id, since } = await setup();
    await f.prisma.studentProfile.update({ where: { userId: id }, data: { discountPct: 20 } });
    const before = await quote(id);
    const s = await f.student(false, true);
    await merge(s.id, id);
    expect(await profile(s.id)).toMatchObject({ discountPct: 20, discountUzs: null, groupJoinedAt: since });
    expect(await quote(s.id)).toEqual(before);
  });

  it("BR-B12: qabul qilingan hisobga ham \"bepul\" o'tadi; o'z chegirmasi va yopiq rejimi saqlanadi", async () => {
    const free = await setup();
    await f.prisma.studentProfile.update({ where: { userId: free.id }, data: { accessMode: "FREE" } });
    const a = await f.pupil();
    await merge(a.id, free.id);
    expect((await profile(a.id)).accessMode).toBe("FREE");

    const other = await setup();
    const data = { accessMode: "FREE", discountPct: 20 } as const;
    await f.prisma.studentProfile.update({ where: { userId: other.id }, data });
    const b = await f.pupil();
    const own = { accessMode: "CLOSED", discountUzs: 50_000 } as const;
    await f.prisma.studentProfile.update({ where: { userId: b.id }, data: own });
    await merge(b.id, other.id);
    expect(await profile(b.id)).toMatchObject({ ...own, discountPct: null });
  });

  it("BR-B13: ikkalasi bir guruhda bo'lsa avvalroq qo'shilgan kun qoladi", async () => {
    const { g, id, since } = await setup();
    const s = await f.pupil();
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { groupId: g } });
    await merge(s.id, id);
    expect((await profile(s.id)).groupJoinedAt).toEqual(since);
  });

  it("BR-S10: \"testga kelmadi\" belgisi ko'chadi, ikkalasida bo'lsa bittasi qoladi", async () => {
    const { id } = await setup();
    const s = await f.student(false, true);
    const data = {
      ...{ title: "Belgi", date: new Date("2026-12-01"), format: "omr", questionCount: 1 },
      ...{ rasch: {}, scaleMax: 1 },
    };
    const [one, two] = await Promise.all([0, 1].map(() => f.prisma.offlineTest.create({ data })));
    const tests = [one?.id ?? "", two?.id ?? ""];
    const mark = (userId: string, offlineTestId: string) => ({ userId, offlineTestId, parents: 0 });
    await f.prisma.offlineAbsence.createMany({
      data: [mark(id, tests[0] ?? ""), mark(id, tests[1] ?? ""), mark(s.id, tests[1] ?? "")],
    });
    await merge(s.id, id);
    const left = await f.prisma.offlineAbsence.findMany({ where: { offlineTestId: { in: tests } } });
    expect(left.map((x) => x.userId)).toEqual([s.id, s.id]);
    await f.prisma.offlineTest.deleteMany({ where: { id: { in: tests } } });
  });
});

describe("o'chirilgan o'quvchi tiklanganda to'lov shartlari (T-414)", () => {
  it("BR-S08, BR-B13: guruhga qo'shilgan kun va belgilangan oylik o'zgarmaydi", async () => {
    const { id, since } = await setup();
    await f.prisma.user.update({ where: { id }, data: { salaryUzs: 900_000 } });
    const before = await quote(id);
    expect((await f.call("DELETE", `/admin/students/${id}`, f.teacher)).statusCode).toBe(204);
    const item = await f.prisma.trashItem.findFirstOrThrow({ where: { entity: "Student", entityId: id } });
    expect((await f.call("POST", `/admin/trash/${item.id}/restore`, f.teacher)).statusCode).toBe(200);
    expect((await profile(id)).groupJoinedAt).toEqual(since);
    expect((await f.prisma.user.findUniqueOrThrow({ where: { id } })).salaryUzs).toBe(900_000);
    expect(await quote(id)).toEqual(before);
  });
});
