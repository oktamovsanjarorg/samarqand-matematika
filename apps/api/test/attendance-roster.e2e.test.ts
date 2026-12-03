import type { AttendanceSheet } from "@samarqand/shared";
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

const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
const OLD = "2026-11-02";

async function group(name: string) {
  const id = (await f.call("POST", "/admin/groups", f.teacher, { name })).json().id as string;
  groupIds.push(id);
  return id;
}
async function accepted() {
  const s = await f.student();
  await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { acceptedAt: new Date() } });
  return s;
}
const add = (g: string, id: string) =>
  f.call("POST", `/admin/groups/${g}/students`, f.teacher, { userIds: [id] });
const put = (g: string, userId: string, status: string, date = OLD) =>
  f.call("PUT", `/admin/groups/${g}/attendance`, f.teacher, { date, marks: [{ userId, status }] });
const sheet = async (g: string, date = OLD) =>
  (await f.call("GET", `/admin/groups/${g}/attendance?date=${date}`, f.teacher)).json() as AttendanceSheet;

describe("davomat varag'i guruh tarkibi bo'yicha (T-245, BR-G01, BR-G02)", () => {
  it("BR-G02: ko'chgan o'quvchining belgisi eski guruhda qoladi va tuzatiladi; yangi guruhda alohida", async () => {
    const [a, b] = [await group("Ko'chish A"), await group("Ko'chish B")];
    const s = await accepted();
    await add(a, s.id);
    expect((await put(a, s.id, "PRESENT")).statusCode).toBe(200);
    await add(b, s.id);
    expect((await put(b, s.id, "ABSENT")).statusCode).toBe(200);

    expect((await sheet(a)).rows).toEqual([
      expect.objectContaining({ userId: s.id, left: true, status: "PRESENT" }),
    ]);
    expect((await sheet(b)).rows).toEqual([
      expect.objectContaining({ userId: s.id, left: false, status: "ABSENT" }),
    ]);
    // Chiqib ketganning shu kungi belgisi tuzatiladi; belgisi yo'q kunda esa u eski guruhda yo'q
    expect((await put(a, s.id, "LATE")).statusCode).toBe(200);
    expect((await sheet(a)).rows[0]?.status).toBe("LATE");
    expect((await put(a, s.id, "LATE", "2026-11-03")).statusCode).toBe(400);
    expect(await f.prisma.attendance.count({ where: { userId: s.id } })).toBe(2);
  });

  it("BR-G01: guruhga qo'shilgan vaqt yoziladi; eski kunda 'keyin qo'shilgan', chiqsa vaqt o'chadi", async () => {
    const g = await group("Keyin qo'shilgan");
    const [old, fresh] = [await accepted(), await accepted()];
    await add(g, old.id);
    await add(g, fresh.id);
    // T-245 dan oldingi a'zo: qo'shilgan vaqti noma'lum (null) — har kuni oddiy a'zo
    await f.prisma.$executeRaw`UPDATE "StudentProfile" SET "groupJoinedAt" = NULL WHERE "userId" = ${old.id}`;
    const joined = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: fresh.id } });
    expect(joined.groupJoinedAt).not.toBeNull();

    const past = await sheet(g);
    expect(past.rows.map((r) => [r.userId, r.later])).toEqual([
      [old.id, false],
      [fresh.id, true],
    ]);
    // Eski davomatni qog'ozdan to'ldirish mumkin
    expect((await put(g, fresh.id, "PRESENT")).statusCode).toBe(200);
    expect((await sheet(g, TODAY)).rows.every((r) => !r.later)).toBe(true);

    await f.call("DELETE", `/admin/groups/${g}/students/${fresh.id}`, f.teacher);
    const out = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: fresh.id } });
    expect(out.groupJoinedAt).toBeNull();
  });
});
