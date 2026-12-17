import type { ParentInvite, ParentLinkResult, StudentBulkResult } from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOT_TOKEN, TEST_BOT_USERNAME } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const manualIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.user.deleteMany({ where: { id: { in: manualIds }, telegramId: null } });
  await f.cleanup();
});

const KEY = { "x-internal-key": internalKey(BOT_TOKEN) };
const phone9 = () => `97${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;
const invite = (id: string, h = f.teacher) => f.call("GET", `/admin/students/${id}/parent-invite`, h);
const preview = (code: string, from: number, headers: Record<string, string> = KEY) =>
  f.call("POST", "/internal/parent-preview", headers, { code, from: { id: from, first_name: "Ota" } });

describe("ota-ona havolasi kartada va botda tasdiq (T-231)", () => {
  it("BR-S11: ustoz qo'lda kiritilgan o'quvchining havolasini oladi, ota-ona ochsa ism bilan so'raladi", async () => {
    const res = await f.call("POST", "/admin/students/bulk", f.teacher, {
      text: `Eliboyeva Aziza, ${phone9()}`,
    });
    const id = (res.json() as StudentBulkResult).created[0]!.id;
    manualIds.push(id);
    const mom = phone9();
    await f.prisma.studentProfile.update({ where: { userId: id }, data: { parentPhones: [`+998${mom}`] } });

    const a = (await invite(id)).json() as ParentInvite;
    expect(a.code).toMatch(/^[0-9A-F]{8}$/);
    expect(a.url).toBe(`https://t.me/${TEST_BOT_USERNAME}?start=p_${a.code}`);
    expect(((await invite(id)).json() as ParentInvite).code).toBe(a.code);

    const tg = Number(f.teacherTg) + 31;
    f.tgIds.push(BigInt(tg));
    expect((await preview(a.code, tg)).json()).toEqual({ status: "ok", studentName: "Eliboyeva Aziza" });
    const link = await f.call("POST", "/internal/parent-link", KEY, {
      code: a.code,
      from: { id: tg, first_name: "Ona" },
      contact: { phone_number: `998${mom}`, user_id: tg },
    });
    expect(link.json() as ParentLinkResult).toEqual({ status: "approved", studentName: "Eliboyeva Aziza" });
  });

  it("o'quvchining /ota kodi bilan bir xil; o'quvchi o'zi ochsa 'self', yo'q kod 'invalid'", async () => {
    const s = await f.student(false);
    const tg = Number(s.telegramId);
    const own = (
      await f.call("POST", "/internal/parent-code", KEY, { from: { id: tg, first_name: "B" } })
    ).json();
    expect(((await invite(s.id)).json() as ParentInvite).code).toBe(own.code);
    expect((await preview(own.code, tg)).json()).toEqual({ status: "self" });
    expect((await preview("00000000", tg)).json()).toEqual({ status: "invalid" });
  });

  it("R-02: o'quvchi ilovada o'z havolasini oladi (kartadagi bilan bir xil); boshqa rolga 403", async () => {
    const s = await f.student(false);
    const mine = await f.call("GET", "/me/parent-invite", s.headers);
    expect(mine.statusCode).toBe(200);
    const body = mine.json() as ParentInvite;
    expect(body.url).toBe(`https://t.me/${TEST_BOT_USERNAME}?start=p_${body.code}`);
    expect(((await invite(s.id)).json() as ParentInvite).code).toBe(body.code);
    expect((await f.call("GET", "/me/parent-invite", f.teacher)).statusCode).toBe(403);
    expect((await f.call("GET", "/me/parent-invite", {})).statusCode).toBe(401);
  });

  it("ruxsat yo'q: o'quvchi, STUDENTS huquqisiz yordamchi va kalitsiz bot so'rovi", async () => {
    const s = await f.student(false);
    expect((await invite(s.id, s.headers)).statusCode).toBe(403);
    const a = await f.student(false);
    await f.call("POST", "/admin/staff", f.teacher, { userId: a.id, permissions: ["PAYMENTS"] });
    expect((await invite(s.id, a.headers)).statusCode).toBe(403);
    expect((await preview("00000000", 1, {})).statusCode).toBe(401);
    expect((await invite(f.teacherTg.toString())).statusCode).toBe(404);
  });
});
