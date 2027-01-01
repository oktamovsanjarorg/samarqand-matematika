import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId = "";
const groups: string[] = [];
const DAY = 86_400_000;

beforeAll(async () => {
  f = await weeklyFixture();
  const data = { name: `Qaytgan ${Date.now()}`, priceUzs: 200_000, durationDays: 30 };
  planId = (await f.prisma.plan.create({ data })).id;
});
afterAll(async () => {
  await f.prisma.group.deleteMany({ where: { id: { in: groups } } });
  await f.cleanup();
  await f.prisma.plan.delete({ where: { id: planId } });
});

async function group(name: string) {
  const g = (await f.prisma.group.create({ data: { name: `${name} ${Date.now()}` } })).id;
  groups.push(g);
  return g;
}

/** Guruhdagi o'quvchi: davomat, naqd to'lov, haftalik urinish, yozishma; 50 kundan beri o'qiydi */
async function oldStudent() {
  const g = await group("Eski guruh");
  const s = await f.student(false);
  const since = new Date(Date.now() - 50 * DAY);
  const data = { fullName: "Eski Ism", groupId: g, acceptedAt: since, discountPct: 20 };
  await f.prisma.studentProfile.update({ where: { userId: s.id }, data });
  await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { groupJoinedAt: since } });
  await f.call("PUT", `/admin/groups/${g}/attendance`, f.teacher, {
    date: "2026-12-01",
    marks: [{ userId: s.id, status: "PRESENT" }],
  });
  const paid = await f.call("POST", `/admin/students/${s.id}/cash-payments`, f.teacher, { planId });
  expect(paid.statusCode).toBe(201);
  const w = await f.weekly(await f.questions());
  await f.prisma.weeklyAttempt.create({ data: { weeklyTestId: w, userId: s.id } });
  await f.prisma.directMessage.create({ data: { userId: s.id, text: "Salom", direction: "IN" } });
  return { ...s, g, w, since };
}

async function remove(id: string) {
  expect((await f.call("DELETE", `/admin/students/${id}`, f.teacher)).statusCode).toBe(204);
  return f.prisma.trashItem.findFirstOrThrow({ where: { entity: "Student", entityId: id } });
}
const restore = (id: string) => f.call("POST", `/admin/trash/${id}/restore`, f.teacher);
const rejoin = (telegramId: bigint, data: object = {}) =>
  f.prisma.user.create({ data: { telegramId, firstName: "Qayta", ...data } });
const profile = (userId: string) => f.prisma.studentProfile.findUniqueOrThrow({ where: { userId } });
const counts = (userId: string) =>
  Promise.all([
    f.prisma.attendance.count({ where: { userId } }),
    f.prisma.payment.count({ where: { userId } }),
    f.prisma.subscription.count({ where: { userId } }),
    f.prisma.weeklyAttempt.count({ where: { userId } }),
    f.prisma.directMessage.count({ where: { userId, text: "Salom" } }),
  ]);

describe("botga qayta kirgan o'quvchini tiklash (T-419)", () => {
  it("BR-S08: eski tarixi, guruhi va to'lov shartlari hozirgi hisobiga qo'shiladi", async () => {
    const s = await oldStudent();
    const item = await remove(s.id);
    const now = await rejoin(s.telegramId);
    expect((await restore(item.id)).statusCode).toBe(200);
    expect(await counts(now.id)).toEqual([1, 1, 1, 1, 1]);
    expect(await profile(now.id)).toMatchObject({
      fullName: "Eski Ism",
      groupId: s.g,
      groupJoinedAt: s.since,
      acceptedAt: s.since,
      discountPct: 20,
    });
    // Ikki nusxa bo'lib qolmaydi; to'liq nusxa arxivda turadi
    expect(await f.prisma.user.count({ where: { id: s.id } })).toBe(0);
    const kept = await f.prisma.trashItem.findUniqueOrThrow({ where: { id: item.id } });
    expect(kept.entity).toBe("Restored:Student");
  });

  it("BR-S08: ustoz qaytgan hisobga bergan guruh va ism saqlanadi, bir testda hozirgi natija qoladi", async () => {
    const s = await oldStudent();
    const item = await remove(s.id);
    const g = await group("Yangi guruh");
    const student = { create: { fullName: "Yangi Ism", groupId: g, acceptedAt: new Date() } };
    const now = await rejoin(s.telegramId, { student });
    const own = await f.prisma.weeklyAttempt.create({ data: { weeklyTestId: s.w, userId: now.id } });
    const joined = (await profile(now.id)).groupJoinedAt;
    expect((await restore(item.id)).statusCode).toBe(200);
    expect(await profile(now.id)).toMatchObject({
      fullName: "Yangi Ism",
      groupId: g,
      groupJoinedAt: joined,
      discountPct: 20,
    });
    const attempts = await f.prisma.weeklyAttempt.findMany({ where: { userId: now.id } });
    expect(attempts.map((a) => a.id)).toEqual([own.id]);
    expect(await counts(now.id)).toEqual([1, 1, 1, 1, 1]);
  });

  it("BR-S08, BR-B03: ikkala hisobning to'langan kunlari ustma-ust tushmaydi", async () => {
    const s = await oldStudent();
    const item = await remove(s.id);
    const now = await rejoin(s.telegramId, { student: { create: {} } });
    await f.call("POST", `/admin/students/${now.id}/cash-payments`, f.teacher, { planId });
    expect((await restore(item.id)).statusCode).toBe(200);
    const last = await f.prisma.subscription.findFirstOrThrow({
      where: { userId: now.id },
      orderBy: { endsAt: "desc" },
    });
    expect(Math.round((last.endsAt.getTime() - Date.now()) / DAY)).toBe(60);
  });

  it("BR-S08: ota-ona bo'lib qaytgan odamga o'quvchilik yozuvi qo'shilmaydi, alohida tiklanadi", async () => {
    const s = await oldStudent();
    const item = await remove(s.id);
    const now = await rejoin(s.telegramId, { role: "PARENT" });
    expect((await restore(item.id)).statusCode).toBe(200);
    const back = await f.prisma.user.findUniqueOrThrow({ where: { id: s.id } });
    expect(back.telegramId).toBeNull();
    expect(await counts(s.id)).toEqual([1, 1, 1, 1, 1]);
    expect(await f.prisma.studentProfile.count({ where: { userId: now.id } })).toBe(0);
    await f.prisma.user.delete({ where: { id: s.id } });
  });
});
