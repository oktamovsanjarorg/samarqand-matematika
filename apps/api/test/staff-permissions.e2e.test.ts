import { ERROR_CODES, STAFF_PERMISSIONS, type Me, type StaffInvite, type StaffRow } from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { INVITE_KEY } from "../src/staff/staff-invite.service";
import { BOT_TOKEN, tgId } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const fresh: number[] = [];
const KEY = { "x-internal-key": internalKey(BOT_TOKEN) };

beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.appSetting.deleteMany({ where: { key: INVITE_KEY } });
  const ids = (
    await f.prisma.user.findMany({ where: { telegramId: { in: fresh.map(BigInt) } }, select: { id: true } })
  ).map((u) => u.id);
  await f.prisma.auditLog.deleteMany({ where: { actorId: { in: ids } } });
  await f.prisma.user.deleteMany({ where: { id: { in: ids } } });
  await f.cleanup();
});

const status = async (url: string, headers: Record<string, string>) =>
  (await f.call("GET", url, headers)).statusCode;

/** Ustoz o'quvchini shu huquqlar bilan yordamchi qiladi */
async function assistant(permissions?: string[]) {
  const s = await f.student(false, true);
  const res = await f.call("POST", "/admin/staff", f.teacher, { userId: s.id, permissions });
  expect(res.statusCode).toBe(200);
  return s;
}

/** Ism va telefonni to'ldirgan yangi o'quvchi: xodimlarga "Yangi o'quvchi" xabari ketadi */
async function newcomer() {
  const s = await f.student(false, true);
  const tg = Number(s.telegramId);
  await f.call("POST", "/me/name", s.headers, { fullName: "Huquq Sinovchi" });
  await f.app.inject({
    method: "POST",
    url: "/api/internal/user-phone",
    headers: KEY,
    payload: {
      from: { id: tg, first_name: "U" },
      contact: { phone_number: `99891${String(tg).slice(-7)}`, user_id: tg },
    },
  });
  return s;
}

describe("T-198 yordamchi huquqlari", () => {
  it("faqat berilgan bo'lim ochiq; bosh sahifa doim; /me va ro'yxatda huquqlar", async () => {
    const a = await assistant(["PAYMENTS"]);
    expect(await status("/admin/payments", a.headers)).toBe(200);
    expect(await status("/admin/dashboard", a.headers)).toBe(200);
    const denied = await f.call("GET", "/admin/courses", a.headers);
    expect(denied.statusCode).toBe(403);
    expect(denied.json()).toMatchObject({ code: ERROR_CODES.NO_PERMISSION });
    for (const url of [
      "/admin/students",
      "/admin/weekly",
      "/admin/groups",
      "/admin/tutor/chats",
      "/admin/trash",
    ])
      expect(await status(url, a.headers), url).toBe(403);

    expect(((await f.call("GET", "/me", a.headers)).json() as Me).permissions).toEqual(["PAYMENTS"]);
    const rows = (await f.call("GET", "/admin/staff", f.teacher)).json() as StaffRow[];
    expect(rows.find((r) => r.id === a.id)?.permissions).toEqual(["PAYMENTS"]);
    expect(rows.find((r) => r.role === "TEACHER")?.permissions).toHaveLength(STAFF_PERMISSIONS.length);
  });

  it("BR-A03: huquq o'zgarsa darhol kuchga kiradi (qayta kirishsiz), auditga yoziladi", async () => {
    const a = await assistant(["PAYMENTS"]);
    const res = await f.call("PATCH", `/admin/staff/${a.id}`, f.teacher, {
      permissions: ["CONTENT", "TESTS"],
    });
    expect(res.statusCode).toBe(200);
    expect(await status("/admin/courses", a.headers)).toBe(200);
    expect(await status("/admin/weekly", a.headers)).toBe(200);
    expect(await status("/admin/payments", a.headers)).toBe(403);
    const log = await f.prisma.auditLog.findFirst({ where: { action: "staff.permissions", entityId: a.id } });
    expect(log?.data).toEqual({ permissions: ["CONTENT", "TESTS"] });
  });

  it("guruh huquqi o'quvchilarni qidira oladi (a'zo qo'shish uchun), kartani ko'rmaydi", async () => {
    const a = await assistant(["GROUPS"]);
    expect(await status("/admin/students?filter=all&q=ab", a.headers)).toBe(200);
    expect(await status(`/admin/students/${a.id}`, a.headers)).toBe(403);
    expect(await status("/admin/offline-tests", a.headers)).toBe(200);
  });

  it("huquqsiz qo'shilsa hammasi (avvalgi xulq); olib tashlanganda huquqlar o'chadi", async () => {
    const a = await assistant();
    expect(await status("/admin/tutor/chats", a.headers)).toBe(200);
    await f.call("DELETE", `/admin/staff/${a.id}`, f.teacher);
    const u = await f.prisma.user.findUniqueOrThrow({ where: { id: a.id } });
    expect(u.permissions).toEqual([]);
  });

  it("ruxsat yo'q: yordamchi huquq bera olmaydi, ustozning huquqi o'zgarmaydi, noto'g'ri huquq 400", async () => {
    const a = await assistant(["CONTENT"]);
    expect(
      (await f.call("PATCH", `/admin/staff/${a.id}`, a.headers, { permissions: ["PAYMENTS"] })).statusCode,
    ).toBe(403);
    const owner = ((await f.call("GET", "/admin/staff", f.teacher)).json() as StaffRow[]).find(
      (r) => r.role === "TEACHER",
    );
    expect(
      (await f.call("PATCH", `/admin/staff/${owner?.id ?? ""}`, f.teacher, { permissions: [] })).statusCode,
    ).toBe(409);
    expect(
      (await f.call("PATCH", `/admin/staff/${a.id}`, f.teacher, { permissions: ["PLANS"] })).statusCode,
    ).toBe(400);
    expect((await f.call("PATCH", `/admin/staff/${a.id}`, {}, { permissions: [] })).statusCode).toBe(401);
  });

  it("taklif havolasi tanlangan huquqlarni beradi", async () => {
    const inv = (
      await f.call("POST", "/admin/staff/invite", f.teacher, { permissions: ["TESTS"] })
    ).json() as StaffInvite;
    expect(inv.permissions).toEqual(["TESTS"]);
    const id = tgId();
    fresh.push(id);
    const used = await f.app.inject({
      method: "POST",
      url: "/api/internal/staff-invite",
      headers: KEY,
      payload: { from: { id, first_name: "Havola" }, code: inv.code },
    });
    expect(used.json()).toEqual({ status: "ok" });
    const u = await f.prisma.user.findUniqueOrThrow({ where: { telegramId: BigInt(id) } });
    expect(u).toMatchObject({ role: "ASSISTANT", permissions: ["TESTS"] });
  });

  it("bot xabarlari va guruh tugmasi faqat shu bo'limi bor yordamchiga", async () => {
    const noStudents = await assistant(["PAYMENTS"]);
    const withStudents = await assistant(["STUDENTS"]);
    const s = await newcomer();
    const got = (a: { telegramId: bigint }) =>
      f.messagesTo(a.telegramId).filter((m) => m.includes("Yangi oʻquvchi"));
    expect(got(noStudents)).toHaveLength(0);
    expect(got(withStudents)).toHaveLength(1);

    const pick = (a: { telegramId: bigint }) =>
      f.app.inject({
        method: "POST",
        url: "/api/internal/student-pick",
        headers: KEY,
        payload: { from: { id: Number(a.telegramId), first_name: "Y" }, studentId: s.id, groupId: null },
      });
    expect((await pick(noStudents)).json()).toEqual({ status: "forbidden" });
    expect((await pick(withStudents)).json()).toMatchObject({ status: "done" });
  });
});
