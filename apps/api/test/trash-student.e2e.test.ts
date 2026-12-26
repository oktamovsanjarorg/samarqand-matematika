import type { TrashRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FULL_ASSISTANT } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId: string;
const groupIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
  planId = (
    await f.prisma.plan.create({ data: { name: `Axlat ${Date.now()}`, priceUzs: 200_000, durationDays: 30 } })
  ).id;
});
afterAll(async () => {
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await f.cleanup();
  await f.prisma.payment.deleteMany({ where: { planId } });
  await f.prisma.subscription.deleteMany({ where: { planId } });
  await f.prisma.plan.delete({ where: { id: planId } });
});

const trashItem = (userId: string) =>
  f.prisma.trashItem.findFirstOrThrow({ where: { entity: "Student", entityId: userId } });

/** O'quvchi: guruh va davomat, haftalik test (javob + rasm), naqd to'lov, tasdiqlangan ota-ona */
async function richStudent(tag: string) {
  const g = (await f.call("POST", "/admin/groups", f.teacher, { name: `Axlat guruh ${tag}` })).json();
  groupIds.push(g.id);
  const s = await f.student();
  await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { fullName: `Oʻchgan ${tag}` } });
  await f.call("POST", `/admin/groups/${g.id}/students`, f.teacher, { userIds: [s.id] });
  await f.call("PUT", `/admin/groups/${g.id}/attendance`, f.teacher, {
    date: "2026-12-01",
    marks: [{ userId: s.id, status: "PRESENT" }],
  });
  const q = await f.questions();
  const w = await f.weekly(q);
  const a = (await f.call("POST", `/weekly/${w}/attempts`, s.headers)).json();
  await f.call("PUT", `/weekly-attempts/${a.id}/answers/${q[0]}`, s.headers, { response: { optionId: "b" } });
  await f.photo(s.headers, { attemptId: a.id, qid: q[0] ?? "" });
  await f.call("POST", `/weekly-attempts/${a.id}/submit`, s.headers);
  expect(
    (await f.call("POST", `/admin/students/${s.id}/cash-payments`, f.teacher, { planId })).statusCode,
  ).toBe(201);
  const parent = await f.student(false, true);
  await f.prisma.user.update({ where: { id: parent.id }, data: { role: "PARENT" } });
  const profile = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: s.id } });
  await f.prisma.parentLink.create({
    data: { parentId: parent.id, studentId: profile.id, status: "APPROVED", phone: "998900000003" },
  });
  return { s, parentId: parent.id, groupId: g.id as string, attemptId: a.id as string };
}

const counts = (userId: string) =>
  Promise.all([
    f.prisma.attendance.count({ where: { userId } }),
    f.prisma.weeklyAnswer.count({ where: { attempt: { userId } } }),
    f.prisma.solutionPhoto.count({ where: { answer: { attempt: { userId } } } }),
    f.prisma.payment.count({ where: { userId } }),
    f.prisma.subscription.count({ where: { userId } }),
    f.prisma.parentLink.count({ where: { student: { userId } } }),
  ]);

describe("o'quvchi axlat qutisida (T-262, BR-S08)", () => {
  it("o'chirilgan o'quvchi axlat qutisida; tiklansa guruh, davomat, urinish, to'lov va ota-ona qaytadi", async () => {
    const { s, groupId, parentId } = await richStudent(String(Date.now()));
    const parentRole = async () =>
      (await f.prisma.user.findUniqueOrThrow({ where: { id: parentId }, select: { role: true } })).role;
    const before = await counts(s.id);
    expect(before.every((n) => n > 0)).toBe(true);

    expect((await f.call("DELETE", `/admin/students/${s.id}`, f.teacher)).statusCode).toBe(204);
    expect(await f.prisma.user.count({ where: { id: s.id } })).toBe(0);
    // T-372: yagona farzandi o'chdi: bo'sh ota-ona kabineti qolmaydi; tiklansa ota-onalik ham qaytadi
    expect(await parentRole()).toBe("STUDENT");
    const item = await trashItem(s.id);
    // T-411: muddat yo'q: bir yildan keyin ham tiklanadi
    await f.prisma.trashItem.update({
      where: { id: item.id },
      data: { deletedAt: new Date(Date.now() - 365 * 86_400_000) },
    });
    const list = (await f.call("GET", "/admin/trash", f.teacher)).json() as TrashRow[];
    expect(list.find((r) => r.id === item.id)).toMatchObject({ entity: "Student" });
    expect(item.title).toMatch(/^Oʻchgan /);

    expect((await f.call("POST", `/admin/trash/${item.id}/restore`, f.teacher)).statusCode).toBe(200);
    const back = await f.prisma.user.findUniqueOrThrow({ where: { id: s.id }, include: { student: true } });
    expect(await parentRole()).toBe("PARENT");
    expect(back.telegramId).toBe(s.telegramId);
    expect(back.student?.groupId).toBe(groupId);
    expect(await counts(s.id)).toEqual(before);
    // T-412: nusxa o'chirilmaydi, ro'yxatdan yashiriladi
    expect((await f.prisma.trashItem.findUniqueOrThrow({ where: { id: item.id } })).entity).toBe(
      "Restored:Student",
    );
  });

  it("T-262: shu orada guruh o'chgan bo'lsa o'quvchi guruhsiz qaytadi, davomati tiklanmaydi", async () => {
    const { s, groupId } = await richStudent(`g${Date.now()}`);
    await f.call("DELETE", `/admin/students/${s.id}`, f.teacher);
    await f.prisma.group.delete({ where: { id: groupId } });
    const item = await trashItem(s.id);
    expect((await f.call("POST", `/admin/trash/${item.id}/restore`, f.teacher)).statusCode).toBe(200);
    const back = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: s.id } });
    expect(back.groupId).toBeNull();
    expect(await f.prisma.attendance.count({ where: { userId: s.id } })).toBe(0);
    expect(await f.prisma.weeklyAnswer.count({ where: { attempt: { userId: s.id } } })).toBeGreaterThan(0);
  });

  it("T-262: o'quvchi shu orada botga qayta kirgan bo'lsa tiklanmaydi (409), yozuv qutida qoladi", async () => {
    const s = await f.student();
    await f.call("DELETE", `/admin/students/${s.id}`, f.teacher);
    const item = await trashItem(s.id);
    await f.prisma.user.create({ data: { telegramId: s.telegramId, firstName: "Qayta" } });
    const res = await f.call("POST", `/admin/trash/${item.id}/restore`, f.teacher);
    expect(res.statusCode).toBe(409);
    expect(res.body).toContain("botga qayta kirgan");
    expect(await f.prisma.trashItem.count({ where: { id: item.id } })).toBe(1);
  });

  it("ruxsat yo'q: o'quvchini axlat qutisidan faqat ustoz ko'radi va tiklaydi", async () => {
    const s = await f.student();
    await f.call("DELETE", `/admin/students/${s.id}`, f.teacher);
    const item = await trashItem(s.id);
    const helper = await f.student(false, true);
    await f.prisma.user.update({ where: { id: helper.id }, data: FULL_ASSISTANT });
    const seen = (await f.call("GET", "/admin/trash", helper.headers)).json() as TrashRow[];
    expect(seen.some((r) => r.id === item.id)).toBe(false);
    expect((await f.call("POST", `/admin/trash/${item.id}/restore`, helper.headers)).statusCode).toBe(403);
    expect((await f.call("DELETE", `/admin/students/${helper.id}`, helper.headers)).statusCode).toBe(403);
  });
});
