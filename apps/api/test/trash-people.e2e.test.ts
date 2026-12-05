import type { AdminOfflineTestDetail, StudentOfflineResult, TrashRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const testIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.offlineTest.deleteMany({ where: { id: { in: testIds } } });
  await f.cleanup();
});

type Headers = Record<string, string>;
const trash = async (h: Headers = f.teacher) => (await f.call("GET", "/admin/trash", h)).json() as TrashRow[];
const restore = (id: string, h: Headers = f.teacher) => f.call("POST", `/admin/trash/${id}/restore`, h);
const unique = () => [...String(Date.now()).slice(-6)].map((d) => "abcdefghij"[Number(d)]).join("");

async function assistant(permissions: ("STUDENTS" | "GROUPS" | "CONTENT")[]) {
  const a = await f.student(false);
  await f.prisma.user.update({ where: { id: a.id }, data: { role: "ASSISTANT", permissions } });
  return a;
}

async function offlineTest(tag: string, name: string) {
  const t = (
    await f.call("POST", "/admin/offline-tests", f.teacher, {
      title: `Axlat testi ${tag}`,
      date: "2026-12-01",
      csv: `Ism;Q1;Q2\n${name};1;0\nBegona ${tag};1;1\n`,
      sections: [],
    })
  ).json() as AdminOfflineTestDetail;
  testIds.push(t.id);
  return t;
}

async function approvedLink(tag: string) {
  const child = await f.student(false);
  const parent = await f.student(false);
  await f.prisma.user.update({ where: { id: parent.id }, data: { role: "PARENT" } });
  const profile = await f.prisma.studentProfile.upsert({
    where: { userId: child.id },
    update: { fullName: `Farzand ${tag}` },
    create: { userId: child.id, fullName: `Farzand ${tag}` },
  });
  const link = await f.prisma.parentLink.create({
    data: {
      parentId: parent.id,
      studentId: profile.id,
      status: "APPROVED",
      phone: "998900000002",
      flags: ["same_phone"],
    },
  });
  return { link, parent, profile };
}

describe("axlat qutisi: offline test va ota-ona (T-260)", () => {
  it("BR-C06: offline test natijalari bilan axlat qutisiga tushadi va o'quvchiga qaytadi", async () => {
    const tag = unique();
    const s = await f.student();
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { fullName: `Aziz T${tag}` } });
    const t = await offlineTest(tag, `Aziz T${tag}`);
    await f.call("POST", `/admin/offline-tests/${t.id}/publish`, f.teacher);
    expect((await f.call("DELETE", `/admin/offline-tests/${t.id}`, f.teacher)).statusCode).toBe(204);
    expect(await f.prisma.offlineResult.count({ where: { offlineTestId: t.id } })).toBe(0);
    expect((await f.call("GET", "/me/offline-results", s.headers)).json()).toEqual([]);

    const row = (await trash()).find((r) => r.entity === "OfflineTest" && r.title.includes(tag));
    expect(row?.title).toBe(`Axlat testi ${tag} (2026-12-01)`);
    expect((await restore(row!.id)).statusCode).toBe(200);
    expect(await f.prisma.offlineResult.count({ where: { offlineTestId: t.id } })).toBe(2);
    const own = (await f.call("GET", "/me/offline-results", s.headers)).json() as StudentOfflineResult[];
    expect(own).toEqual([expect.objectContaining({ title: `Axlat testi ${tag}`, correct: 1 })]);
    expect((await restore(row!.id)).statusCode).toBe(404);
  });

  it("BR-C06: tiklashda o'chib ketgan o'quvchi bog'lanishi uziladi, natija qoladi", async () => {
    const tag = unique();
    const s = await f.student();
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { fullName: `Botir T${tag}` } });
    const t = await offlineTest(tag, `Botir T${tag}`);
    await f.call("DELETE", `/admin/offline-tests/${t.id}`, f.teacher);
    await f.prisma.user.delete({ where: { id: s.id } });
    const row = (await trash()).find((r) => r.entity === "OfflineTest" && r.title.includes(tag));
    expect((await restore(row!.id)).statusCode).toBe(200);
    const results = await f.prisma.offlineResult.findMany({ where: { offlineTestId: t.id } });
    expect(results.map((r) => r.userId)).toEqual([null, null]);
  });

  it("BR-S09: ajratilgan ota-ona axlat qutisidan qaytadi; qayta so'rov bo'lsa 409", async () => {
    const tag = unique();
    const { link, parent, profile } = await approvedLink(tag);
    expect((await f.call("DELETE", `/admin/parent-links/${link.id}`, f.teacher)).statusCode).toBe(204);
    const row = (await trash()).find((r) => r.entity === "ParentLink" && r.title.includes(`Farzand ${tag}`));
    expect(row).toBeDefined();
    expect((await restore(row!.id)).statusCode).toBe(200);
    expect(await f.prisma.parentLink.findUnique({ where: { id: link.id } })).toMatchObject({
      status: "APPROVED",
      flags: ["same_phone"],
    });

    await f.call("DELETE", `/admin/parent-links/${link.id}`, f.teacher);
    await f.prisma.parentLink.create({
      data: { parentId: parent.id, studentId: profile.id, status: "PENDING", phone: "998900000002" },
    });
    const again = (await trash()).find(
      (r) => r.entity === "ParentLink" && r.title.includes(`Farzand ${tag}`),
    );
    const res = await restore(again!.id);
    expect(res.statusCode).toBe(409);
    expect(res.json().message).toContain("qayta soʻrov yuborgan");
  });

  it("ruxsat yo'q: yordamchi faqat o'z bo'limi yozuvini ko'radi va tiklaydi; butunlay o'chirish faqat ustozda", async () => {
    const tag = unique();
    const t = await offlineTest(tag, `Yo'q ${tag}`);
    await f.call("DELETE", `/admin/offline-tests/${t.id}`, f.teacher);
    const row = (await trash()).find((r) => r.entity === "OfflineTest" && r.title.includes(tag))!;

    const people = await assistant(["STUDENTS"]);
    expect((await trash(people.headers)).some((r) => r.entity === "OfflineTest")).toBe(false);
    expect((await restore(row.id, people.headers)).statusCode).toBe(403);
    const payer = await f.student(false);
    await f.prisma.user.update({
      where: { id: payer.id },
      data: { role: "ASSISTANT", permissions: ["PAYMENTS"] },
    });
    expect((await f.call("GET", "/admin/trash", payer.headers)).statusCode).toBe(403);

    const groups = await assistant(["GROUPS"]);
    expect((await trash(groups.headers)).some((r) => r.id === row.id)).toBe(true);
    expect((await f.call("DELETE", `/admin/trash/${row.id}`, groups.headers)).statusCode).toBe(403);
    expect((await f.call("DELETE", `/admin/trash/${row.id}`, f.teacher)).statusCode).toBe(204);
    expect(await f.prisma.trashItem.count({ where: { id: row.id } })).toBe(0);
    const purge = await f.prisma.auditLog.findFirst({ where: { action: "trash.purge", entityId: t.id } });
    expect(purge?.data).toEqual({ title: `Axlat testi ${tag} (2026-12-01)` });
  });

  it("BR-C06: 30 kun o'tib o'chganlar jurnalga trash.expire bo'lib yoziladi", async () => {
    const title = `Eski test ${unique()}`;
    await f.prisma.trashItem.create({
      data: {
        entity: "OfflineTest",
        entityId: "eski",
        title,
        data: {},
        deletedAt: new Date(Date.now() - 31 * 86_400_000),
      },
    });
    await trash();
    const log = await f.prisma.auditLog.findFirst({
      where: { action: "trash.expire" },
      orderBy: { createdAt: "desc" },
    });
    expect(JSON.stringify(log?.data)).toContain(title);
    await f.prisma.auditLog.deleteMany({ where: { action: "trash.expire", actorId: null } });
  });
});
