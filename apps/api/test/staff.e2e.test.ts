import type { StaffRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { menus } from "./helpers";
import { StaffMenuService } from "../src/staff/staff-menu.service";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.cleanup();
});

const ids = (rows: StaffRow[]) => rows.map((r) => r.id);

describe("Yordamchilar (T-086)", () => {
  it("BR-A05: ustoz o'quvchini yordamchi qiladi, huquq darhol ishlaydi, qaytarilsa yo'qoladi", async () => {
    const s = await f.student(false);
    expect((await f.call("GET", "/admin/students", s.headers)).statusCode).toBe(403);

    const added = await f.call("POST", "/admin/staff", f.teacher, { userId: s.id });
    expect(added.statusCode).toBe(200);
    expect((added.json() as StaffRow[]).find((r) => r.id === s.id)).toMatchObject({ role: "ASSISTANT" });
    expect((await f.call("GET", "/admin/students", s.headers)).statusCode).toBe(200);
    expect(f.messagesTo(s.telegramId)).toEqual([expect.stringContaining("/admin")]);

    // yordamchi boshqa yordamchi tayinlay olmaydi va ro'yxatni ko'rmaydi
    expect((await f.call("GET", "/admin/staff", s.headers)).statusCode).toBe(403);
    expect((await f.call("POST", "/admin/staff", s.headers, { userId: s.id })).statusCode).toBe(403);
    // ikki marta tayinlab bo'lmaydi
    expect((await f.call("POST", "/admin/staff", f.teacher, { userId: s.id })).statusCode).toBe(409);

    const removed = await f.call("DELETE", `/admin/staff/${s.id}`, f.teacher);
    expect(removed.statusCode).toBe(200);
    expect(ids(removed.json() as StaffRow[])).not.toContain(s.id);
    expect((await f.call("GET", "/admin/students", s.headers)).statusCode).toBe(403);
    expect(f.messagesTo(s.telegramId)[1]).toContain("olib tashlandi");

    const log = await f.prisma.auditLog.findMany({
      where: { entityId: s.id },
      orderBy: { createdAt: "asc" },
    });
    expect(log.map((l) => l.action)).toEqual(["staff.add", "staff.remove"]);
  });

  it("T-370: yordamchi bo'lsa chatidagi tugma panelni ochadi, olib tashlansa umumiy tugma qaytadi", async () => {
    const s = await f.student(false);
    const mine = () => menus.filter((m) => m.chatId === s.telegramId).map((m) => m.url);
    await f.call("POST", "/admin/staff", f.teacher, { userId: s.id });
    expect(mine()).toEqual([expect.stringMatching(/\/admin\/login$/)]);
    // Deploy'dan keyin ham qo'yiladi: faqat xodimlarga
    const pupil = await f.student(false);
    await f.app.get(StaffMenuService).syncAll();
    expect(mine()).toHaveLength(2);
    expect(menus.some((m) => m.chatId === pupil.telegramId)).toBe(false);
    await f.call("DELETE", `/admin/staff/${s.id}`, f.teacher);
    expect(mine().at(-1)).toBeNull();
  });

  it("BR-A05: ustozni (egani) va ota-onani bu yerdan o'zgartirib bo'lmaydi; noma'lum foydalanuvchi 404", async () => {
    const list = (await f.call("GET", "/admin/staff", f.teacher)).json() as StaffRow[];
    const owner = list.find((r) => r.role === "TEACHER");
    expect(owner).toBeDefined();
    expect((await f.call("DELETE", `/admin/staff/${owner?.id ?? ""}`, f.teacher)).statusCode).toBe(409);
    expect((await f.call("POST", "/admin/staff", f.teacher, { userId: owner?.id })).statusCode).toBe(409);

    const p = await f.student(false);
    await f.prisma.user.update({ where: { id: p.id }, data: { role: "PARENT" } });
    expect((await f.call("POST", "/admin/staff", f.teacher, { userId: p.id })).statusCode).toBe(409);
    expect((await f.call("POST", "/admin/staff", f.teacher, { userId: "yoq" })).statusCode).toBe(404);
    expect((await f.call("POST", "/admin/staff", f.teacher, {})).statusCode).toBe(400);
  });

  it("t1218: yordamchi kartasi faqat ustozga: ish hisobi, noma'lum xodim 404, yordamchiga 403", async () => {
    const s = await f.student(false);
    await f.call("POST", "/admin/staff", f.teacher, { userId: s.id });
    const res = await f.call("GET", `/admin/staff/${s.id}/card`, f.teacher);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      staff: { id: s.id, role: "ASSISTANT" },
      salaryUzs: null,
      activity: { lessons: 0, marks: 0, reviewed: 0, groups: [] },
    });
    expect((await f.call("GET", `/admin/staff/${s.id}/card?month=2026-13`, f.teacher)).statusCode).toBe(400);
    expect((await f.call("GET", "/admin/staff/nope/card", f.teacher)).statusCode).toBe(404);
    expect((await f.call("GET", `/admin/staff/${s.id}/card`, s.headers)).statusCode).toBe(403);
    await f.call("DELETE", `/admin/staff/${s.id}`, f.teacher);
  });

  it("tokensiz 401", async () => {
    expect((await f.call("GET", "/admin/staff", {})).statusCode).toBe(401);
  });
});
