import type { AttendanceSheet } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AttendanceService } from "../src/groups/attendance.service";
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
const settle = () => f.app.get(AttendanceService).settled();

async function setup() {
  const a = await f.student();
  // Qabul qilingan: guruhga qo'shilganda "qabul qilindi" xabari bormasin (T-244)
  await f.prisma.studentProfile.update({
    where: { userId: a.id },
    data: { fullName: "Bekor Anvar", acceptedAt: new Date() },
  });
  const p = await f.student(false);
  await f.prisma.user.update({ where: { id: p.id }, data: { role: "PARENT" } });
  const profile = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: a.id } });
  await f.prisma.parentLink.create({
    data: { parentId: p.id, studentId: profile.id, status: "APPROVED", phone: "998900000001" },
  });
  const g = (await f.call("POST", "/admin/groups", f.teacher, { name: "Bekor guruh" })).json().id as string;
  groupIds.push(g);
  await f.call("POST", `/admin/groups/${g}/students`, f.teacher, { userIds: [a.id] });
  return { a, p, g };
}

const mark = (g: string, userId: string, date: string) =>
  f.call("PUT", `/admin/groups/${g}/attendance`, f.teacher, {
    date,
    marks: [{ userId, status: "ABSENT" }],
  });
const unmark = (g: string, userId: string, date: string, headers: Record<string, string> = f.teacher) =>
  f.call("DELETE", `/admin/groups/${g}/attendance/${userId}?date=${date}`, headers);

describe("davomat belgisini olib tashlash (T-243, BR-G02, BR-G03)", () => {
  it("BR-G03: xabari ketgan bugungi belgi olib tashlansa o'quvchi va ota-onaga 'bekor qilindi'", async () => {
    const { a, p, g } = await setup();
    await mark(g, a.id, TODAY);
    await settle();
    const res = await unmark(g, a.id, TODAY);
    expect(res.statusCode).toBe(200);
    expect((res.json() as AttendanceSheet).rows[0]).toMatchObject({ userId: a.id, status: null });
    await settle();
    expect(f.messagesTo(p.telegramId)[1]).toMatch(
      /^✏️ <b>Bekor Anvar<\/b> haqida .* kuni yuborilgan davomat xabari xato edi, ustoz uni olib tashladi \(Bekor guruh\)\. Eʼtibor bermang\.$/,
    );
    expect(f.messagesTo(a.telegramId)[1]).toContain("davomat belgingiz bekor qilindi");
    expect(await f.prisma.attendance.count({ where: { userId: a.id } })).toBe(0);
  });

  it("BR-G03: eski kun belgisi jim o'chadi; belgi yo'q bo'lsa 404", async () => {
    const { a, p, g } = await setup();
    await mark(g, a.id, OLD);
    expect((await unmark(g, a.id, OLD)).statusCode).toBe(200);
    await settle();
    expect(f.messagesTo(p.telegramId)).toEqual([]);
    expect(f.messagesTo(a.telegramId)).toEqual([]);
    expect((await unmark(g, a.id, OLD)).statusCode).toBe(404);
    expect((await unmark(g, a.id, "bugun")).statusCode).toBe(400);
  });

  it("ruxsat yo'q: o'quvchiga 403, tokensiz 401", async () => {
    const { a, g } = await setup();
    await mark(g, a.id, OLD);
    expect((await unmark(g, a.id, OLD, a.headers)).statusCode).toBe(403);
    expect((await unmark(g, a.id, OLD, {})).statusCode).toBe(401);
    expect(await f.prisma.attendance.count({ where: { userId: a.id } })).toBe(1);
  });
});
