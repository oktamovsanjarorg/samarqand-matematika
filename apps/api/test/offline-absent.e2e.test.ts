import type { AdminOfflineTestDetail, OfflineAbsentRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const groupIds: string[] = [];
const testIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.offlineTest.deleteMany({ where: { id: { in: testIds } } });
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await f.cleanup();
});

const tag = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

/** Guruh: kelgan (faylda bor) va kelmagan (ota-onasi tasdiqlangan) o'quvchi */
async function setup() {
  const t = tag();
  const g = await f.prisma.group.create({ data: { name: `Kelmagan guruh ${t}` } });
  groupIds.push(g.id);
  const came = await f.student();
  const absent = await f.student();
  const parent = await f.student(false);
  await f.prisma.user.update({ where: { id: parent.id }, data: { role: "PARENT" } });
  for (const [s, name] of [
    [came, `Keldi ${t}`],
    [absent, `Kelmadi ${t}`],
  ] as const)
    await f.prisma.studentProfile.update({
      where: { userId: s.id },
      data: { fullName: name, groupId: g.id },
    });
  const profile = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: absent.id } });
  await f.prisma.parentLink.create({
    data: { parentId: parent.id, studentId: profile.id, status: "APPROVED", phone: "998900000071" },
  });
  const test = (
    await f.call("POST", "/admin/offline-tests", f.teacher, {
      title: `Haftalik ${t}`,
      date: "2026-12-05",
      csv: `Ism;Q1;Q2\nKeldi ${t};1;0\n`,
      sections: [],
      groupIds: [g.id],
    })
  ).json() as AdminOfflineTestDetail;
  testIds.push(test.id);
  return { t, test, came, absent, parent };
}

describe("T-283 offline testga kelmaganlar ota-onasiga ogohlantirish", () => {
  it("kelmagan guruh a'zosi ro'yxatda; ota-onasiga izoh bilan xabar bir marta boradi", async () => {
    const { t, test, absent, parent } = await setup();
    const list = (
      await f.call("GET", `/admin/offline-tests/${test.id}/absent`, f.teacher)
    ).json() as OfflineAbsentRow[];
    expect(list).toEqual([{ userId: absent.id, name: `Kelmadi ${t}`, parents: 1, notifiedAt: null }]);

    const res = await f.call("POST", `/admin/offline-tests/${test.id}/absent-notices`, f.teacher, {
      userIds: [absent.id],
      note: "Dushanba kuni qayta topshiradi",
    });
    expect(res.json()).toEqual({ students: 1, parents: 1 });
    const msg = f.messagesTo(parent.telegramId).at(-1);
    expect(msg).toContain(
      `<b>Kelmadi ${t}</b> Shanba, 5-dekabr kuni boʻlgan «Haftalik ${t}» testiga kelmadi.`,
    );
    expect(msg).toContain("Ustoz izohi: Dushanba kuni qayta topshiradi");

    const after = (
      await f.call("GET", `/admin/offline-tests/${test.id}/absent`, f.teacher)
    ).json() as OfflineAbsentRow[];
    expect(after[0]?.notifiedAt).not.toBeNull();
    const again = await f.call("POST", `/admin/offline-tests/${test.id}/absent-notices`, f.teacher, {
      userIds: [absent.id],
    });
    expect(again.statusCode).toBe(400);
    const audit = await f.prisma.auditLog.findFirst({
      where: { action: "offline.absent", entityId: test.id },
    });
    expect(audit?.data).toEqual({ students: 1, parents: 1, note: true });
  });

  it("T-284: test ikki guruhga yoziladi: nomlar ro'yxatda, ikkala guruhdan kelmaganlar chiqadi", async () => {
    const { t, absent } = await setup();
    const g2 = await f.prisma.group.create({ data: { name: `Ikkinchi guruh ${t}` } });
    groupIds.push(g2.id);
    const other = await f.student();
    await f.prisma.studentProfile.update({
      where: { userId: other.id },
      data: { fullName: `Boshqa ${t}`, groupId: g2.id },
    });
    const g1 = (await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: absent.id } })).groupId!;
    const test = (
      await f.call("POST", "/admin/offline-tests", f.teacher, {
        title: `Ikki guruh ${t}`,
        date: "2026-12-05",
        csv: `Ism;Q1\nKeldi ${t};1\n`,
        sections: [],
        groupIds: [g1, g2.id],
      })
    ).json() as AdminOfflineTestDetail;
    testIds.push(test.id);
    expect(test.groupName).toBe(`Kelmagan guruh ${t}, Ikkinchi guruh ${t}`);
    const list = (
      await f.call("GET", `/admin/offline-tests/${test.id}/absent`, f.teacher)
    ).json() as OfflineAbsentRow[];
    expect(list.map((r) => r.name).sort()).toEqual([`Boshqa ${t}`, `Kelmadi ${t}`]);
    const bad = await f.call("POST", "/admin/offline-tests", f.teacher, {
      title: `Yo'q guruh ${t}`,
      date: "2026-12-05",
      csv: "Ism;Q1\nX;1\n",
      sections: [],
      groupIds: ["yoqguruh"],
    });
    expect(bad.statusCode).toBe(404);
  });

  it("kelgan o'quvchiga yoki guruhsiz testda yuborilmaydi (400)", async () => {
    const { test, came } = await setup();
    const res = await f.call("POST", `/admin/offline-tests/${test.id}/absent-notices`, f.teacher, {
      userIds: [came.id],
    });
    expect(res.statusCode).toBe(400);
  });

  it("ruxsat yo'q: o'quvchi va GROUPS huquqisiz yordamchi 403", async () => {
    const { test, absent } = await setup();
    expect((await f.call("GET", `/admin/offline-tests/${test.id}/absent`, absent.headers)).statusCode).toBe(
      403,
    );
    const payer = await f.student(false);
    await f.prisma.user.update({
      where: { id: payer.id },
      data: { role: "ASSISTANT", permissions: ["PAYMENTS"] },
    });
    const res = await f.call("POST", `/admin/offline-tests/${test.id}/absent-notices`, payer.headers, {
      userIds: [absent.id],
    });
    expect(res.statusCode).toBe(403);
  });
});
