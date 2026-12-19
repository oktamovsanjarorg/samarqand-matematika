import type { MyProfile, MySchool } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const groupIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await f.cleanup();
});

const day = (ago: number) => new Date(new Date(Date.now() - ago * 24 * 3600_000).toISOString().slice(0, 10));

describe("o'quvchi profili: guruh, ota-ona, davomat (T-065)", () => {
  it("t1218: guruhsiz o'quvchi profilni ko'rmaydi (403 NOT_MEMBER); guruhdagining davomati bo'sh", async () => {
    const lone = await f.student(true, true);
    const closed = await f.call("GET", "/me/school", lone.headers);
    expect(closed.statusCode).toBe(403);
    expect(closed.json()).toMatchObject({ code: "NOT_MEMBER" });
    const s = await f.student();
    const res = await f.call("GET", "/me/school", s.headers);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      group: { name: "E2E a'zolik guruhi" },
      parents: { approved: 0, pending: 0 },
      attendance: [],
      nextLesson: null,
    });
  });

  it("BR-G02: jadval, keyingi dars, 30 kunlik davomat vazifa va izoh bilan; faqat o'ziniki", async () => {
    const [s, other] = [await f.student(), await f.student()];
    const g = await f.prisma.group.create({
      data: { name: "Profil guruhi", schedule: "Du, Chor, Ju 15:00" },
    });
    groupIds.push(g.id);
    for (const u of [s, other])
      await f.prisma.studentProfile.update({ where: { userId: u.id }, data: { groupId: g.id } });
    await f.prisma.attendance.createMany({
      data: [
        { groupId: g.id, userId: s.id, date: day(5), status: "LATE" },
        {
          groupId: g.id,
          userId: s.id,
          date: day(2),
          status: "PRESENT",
          homework: "PARTIAL",
          note: "4-misol",
        },
        { groupId: g.id, userId: s.id, date: day(40), status: "ABSENT" },
        { groupId: g.id, userId: other.id, date: day(1), status: "ABSENT" },
      ],
    });
    const body = (await f.call("GET", "/me/school", s.headers)).json() as MySchool;
    expect(body.group).toEqual({ name: "Profil guruhi", schedule: "Du, Chor, Ju 15:00" });
    expect(body.attendance).toEqual([
      { date: day(2).toISOString().slice(0, 10), status: "PRESENT", homework: "PARTIAL", note: "4-misol" },
      { date: day(5).toISOString().slice(0, 10), status: "LATE", homework: null, note: null },
    ]);
    expect(body.nextLesson?.time).toBe("15:00");
    expect([1, 3, 5]).toContain(new Date(body.nextLesson!.date).getUTCDay());
  });

  it("R-02: nashr qilingan test bo'lsa profilda hasPractice true, ota-onada false", async () => {
    const s = await f.student();
    await f.weekly(await f.questions());
    const profile = async (h: Record<string, string>) =>
      (await f.call("GET", "/me/profile", h)).json() as MyProfile;
    expect((await profile(s.headers)).hasPractice).toBe(true);
    await f.prisma.user.update({ where: { id: s.id }, data: { role: "PARENT" } });
    expect((await profile(s.headers)).hasPractice).toBe(false);
  });

  it("xodimga 403", async () => {
    expect((await f.call("GET", "/me/school", f.teacher)).statusCode).toBe(403);
  });
});
