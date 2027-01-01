import {
  ERROR_CODES,
  MESSAGES_PER_HOUR,
  type AdminDashboard,
  type MessageView,
  type ThreadRow,
  type ThreadView,
  type TrashRow,
} from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOT_TOKEN } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(() => f.cleanup());

type Headers = Record<string, string>;
const KEY = { "x-internal-key": internalKey(BOT_TOKEN) };
const write = (h: Headers, text: string) => f.call("POST", "/me/messages", h, { text });
const mine = async (h: Headers) => (await f.call("GET", "/me/messages", h)).json() as MessageView[];
const thread = async (id: string) =>
  (await f.call("GET", `/admin/messages/${id}`, f.teacher)).json() as ThreadView;
const list = async (query = "") =>
  (await f.call("GET", `/admin/messages${query}`, f.teacher)).json() as ThreadRow[];
const bot = (telegramId: bigint, text: string, key: Headers = KEY) =>
  f.call("POST", "/internal/message", key, { from: { id: Number(telegramId), first_name: "U" }, text });

async function parentOf(studentId: string) {
  const p = await f.student(false);
  await f.prisma.user.update({ where: { id: p.id }, data: { role: "PARENT" } });
  const profile = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: studentId } });
  await f.prisma.parentLink.create({
    data: { parentId: p.id, studentId: profile.id, status: "APPROVED", phone: "998900000004" },
  });
  return p;
}

describe("ustoz bilan yozishma (T-358)", () => {
  it("BR-X01: ilova va botdagi xabar bitta suhbatda; ustozga birinchisi haqida bitta bot xabari", async () => {
    const s = await f.student();
    const before = f.messagesTo(f.teacherTg).length;
    expect((await write(s.headers, "  Ertaga dars bormi? <b>  ")).statusCode).toBe(200);
    expect((await bot(s.telegramId, "Javob kutaman")).json()).toEqual({ status: "sent" });
    expect((await mine(s.headers)).map((m) => [m.direction, m.text])).toEqual([
      ["IN", "Ertaga dars bormi? <b>"],
      ["IN", "Javob kutaman"],
    ]);
    const notes = f.messagesTo(f.teacherTg).slice(before);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain("Ertaga dars bormi? &lt;b&gt;");
    expect(f.buttonsTo(f.teacherTg).at(-1)?.url).toMatch(new RegExp(`/messages/${s.id}$`));
  });

  it("BR-X03: javob egasiga botda va ilovada boradi, navbatdan chiqadi, xodim ismi ko'rinmaydi", async () => {
    const s = await f.student();
    await write(s.headers, "Savol");
    const dash = async () =>
      ((await f.call("GET", "/admin/dashboard", f.teacher)).json() as AdminDashboard).todo.messages;
    const waiting = await dash();
    expect((await list("?filter=waiting")).find((r) => r.userId === s.id)?.waiting).toBe(1);

    const res = await f.call("POST", `/admin/messages/${s.id}`, f.teacher, { text: "Bor, <soat 9>" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ waiting: 0, reachable: true });
    expect((res.json() as ThreadView).messages.at(-1)?.author).toBeTruthy();
    expect(f.messagesTo(s.telegramId).at(-1)).toContain("Bor, &lt;soat 9&gt;");
    expect((await mine(s.headers)).at(-1)).toMatchObject({ direction: "OUT", author: null });
    expect(await dash()).toBe(waiting - 1);
    expect((await list("?filter=waiting")).some((r) => r.userId === s.id)).toBe(false);
    expect((await list()).some((r) => r.userId === s.id)).toBe(true);
  });

  it("T-380: oxirgi javobi Telegram'ga yetmagan suhbat Muammolar filtrida, keyingi yetkazilgan javob tozalaydi", async () => {
    const [ok, lost] = [await f.student(), await f.student()];
    for (const s of [ok, lost]) await f.call("POST", `/admin/messages/${s.id}`, f.teacher, { text: "Salom" });
    // Bot bloklangan holat: Telegram rad etgan javob
    await f.prisma.directMessage.create({
      data: { userId: lost.id, direction: "OUT", text: "Yetmadi", delivered: false },
    });
    const problems = (await list("?filter=problems")).map((r) => r.userId);
    expect(problems).toContain(lost.id);
    expect(problems).not.toContain(ok.id);
    expect((await list()).find((r) => r.userId === lost.id)?.problem).toBe(true);
    await f.call("POST", `/admin/messages/${lost.id}`, f.teacher, { text: "Yana" });
    expect((await list("?filter=problems")).map((r) => r.userId)).not.toContain(lost.id);
  });

  it("T-382: bot xabarlari va ilovadagi ishlar suhbatda; o'quvchining o'ziga bot xabari takrorlanmaydi", async () => {
    const s = await f.student();
    await f.call("POST", "/me/name", s.headers, { fullName: "Faol Oquvchi" });
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { acceptedAt: null } });
    expect((await f.call("POST", `/admin/students/${s.id}/accept`, f.teacher)).statusCode).toBe(200);
    const plan = await f.prisma.plan.create({
      data: { name: "T-382 tarif", priceUzs: 100_000, durationDays: 30 },
    });
    const pay = await f.prisma.payment.create({
      data: { userId: s.id, planId: plan.id, amountUzs: 100_000, status: "REJECTED", reviewedAt: new Date() },
    });
    try {
      const t = await thread(s.id);
      const bot = t.messages.find((m) => m.kind === "bot");
      expect(bot).toMatchObject({ direction: "OUT", delivered: true });
      expect(bot?.text).not.toContain("<");
      expect(t.messages.some((m) => m.kind === "event" && m.text.includes("Toʻlov cheki"))).toBe(true);
      expect(t.messages.find((m) => m.id === `ev:pr:${pay.id}`)?.problem).toBe(true);
      expect(t.waiting).toBe(0);
      // Yozmagan, lekin ilovada faol: ro'yxatda bor
      const row = (await list()).find((r) => r.userId === s.id);
      expect(row?.lastKind).toBe("event");
      expect((await mine(s.headers)).some((m) => m.text === bot?.text)).toBe(false);
    } finally {
      await f.prisma.payment.delete({ where: { id: pay.id } });
      await f.prisma.plan.delete({ where: { id: plan.id } });
    }
  });

  it("T-383: Yangi xabar: botdagi o'quvchi va ota-ona topiladi, bloklangan va xodim yo'q", async () => {
    const s = await f.student();
    await f.call("POST", "/me/name", s.headers, { fullName: "Yangisuhbat Topiladi" });
    const p = await parentOf(s.id);
    const found = (
      await f.call("GET", "/admin/messages/people?q=yangisuhbat", f.teacher)
    ).json() as ThreadRow[];
    expect(found.map((r) => r.userId).sort()).toEqual([s.id, p.id].sort());
    expect(found.find((r) => r.userId === p.id)?.role).toBe("PARENT");
    expect((await f.call("GET", "/admin/messages/people?q=y", f.teacher)).json()).toEqual([]);
    await f.prisma.user.update({ where: { id: s.id }, data: { isBlocked: true } });
    const after = (
      await f.call("GET", "/admin/messages/people?q=yangisuhbat", f.teacher)
    ).json() as ThreadRow[];
    expect(after.map((r) => r.userId)).toEqual([p.id]);
  });

  it("ota-ona farzandi ismi bilan topiladi; 'Javob shart emas' navbatdan chiqaradi", async () => {
    const child = await f.student();
    const name = `Yozishma ${Date.now()}`;
    await f.prisma.studentProfile.update({ where: { userId: child.id }, data: { fullName: name } });
    const p = await parentOf(child.id);
    await write(p.headers, "Rahmat");
    const rows = await list(`?q=${encodeURIComponent(name)}`);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: p.id, role: "PARENT", waiting: 1, students: [{ name }] });

    const sent = f.messagesTo(p.telegramId).length;
    expect((await f.call("POST", `/admin/messages/${p.id}/handled`, f.teacher)).json()).toMatchObject({
      waiting: 0,
    });
    expect(f.messagesTo(p.telegramId)).toHaveLength(sent);
  });

  it("BR-X02: soatlik chegara, bo'sh va uzun matn qabul qilinmaydi", async () => {
    const s = await f.student();
    expect((await write(s.headers, "   ")).statusCode).toBe(400);
    expect((await write(s.headers, "a".repeat(2001))).statusCode).toBe(400);
    expect((await bot(s.telegramId, "a".repeat(2001))).json()).toEqual({ status: "long" });
    await f.prisma.directMessage.createMany({
      data: Array.from({ length: MESSAGES_PER_HOUR }, () => ({
        userId: s.id,
        direction: "IN" as const,
        text: "x",
      })),
    });
    expect((await write(s.headers, "yana")).statusCode).toBe(429);
    expect((await bot(s.telegramId, "yana")).json()).toEqual({ status: "limit" });
    expect(await f.prisma.directMessage.count({ where: { userId: s.id } })).toBe(MESSAGES_PER_HOUR);
  });

  it("BR-X03: botga kirmagan o'quvchiga yozib bo'lmaydi; xodim bilan suhbat ochilmaydi", async () => {
    const manual = await f.prisma.user.create({ data: { firstName: "Qoʻlda" } });
    expect((await thread(manual.id)).reachable).toBe(false);
    const res = await f.call("POST", `/admin/messages/${manual.id}`, f.teacher, { text: "Salom" });
    expect(res.statusCode).toBe(400);
    expect(await f.prisma.directMessage.count({ where: { userId: manual.id } })).toBe(0);
    await f.prisma.user.delete({ where: { id: manual.id } });

    const staff = await f.prisma.user.findUniqueOrThrow({ where: { telegramId: f.teacherTg } });
    expect((await f.call("GET", `/admin/messages/${staff.id}`, f.teacher)).statusCode).toBe(404);
    expect((await bot(f.teacherTg, "Salom")).json()).toEqual({ status: "staff" });
  });

  it("o'chirilgan o'quvchi tiklansa yozishmasi ham qaytadi (BR-S08)", async () => {
    const s = await f.student();
    await write(s.headers, "Saqlansin");
    await f.call("POST", `/admin/messages/${s.id}`, f.teacher, { text: "Javob" });
    await f.call("DELETE", `/admin/students/${s.id}`, f.teacher);
    expect(await f.prisma.directMessage.count({ where: { userId: s.id } })).toBe(0);
    const item = await f.prisma.trashItem.findFirstOrThrow({ where: { entity: "Student", entityId: s.id } });
    const rows = (await f.call("GET", "/admin/trash", f.teacher)).json() as TrashRow[];
    expect(rows.some((r) => r.id === item.id)).toBe(true);
    await f.call("POST", `/admin/trash/${item.id}/restore`, f.teacher);
    expect((await thread(s.id)).messages.filter((m) => m.kind === "text").map((m) => m.text)).toEqual([
      "Saqlansin",
      "Javob",
    ]);
  });

  it("ruxsat yo'q: boshqa rollar, STUDENTS huquqisiz yordamchi, ko'rish rejimi, kalitsiz va bloklangan", async () => {
    const s = await f.student();
    for (const [method, url] of [
      ["GET", "/admin/messages"],
      ["GET", "/admin/messages/people?q=ab"],
      ["GET", `/admin/messages/${s.id}`],
      ["POST", `/admin/messages/${s.id}`],
      ["POST", `/admin/messages/${s.id}/handled`],
    ] as const)
      expect((await f.call(method, url, s.headers, { text: "x" })).statusCode, url).toBe(403);
    expect((await write(f.teacher, "x")).statusCode).toBe(403);
    expect((await f.call("GET", "/me/messages", f.teacher)).statusCode).toBe(403);
    expect((await bot(s.telegramId, "x", {})).statusCode).toBeGreaterThanOrEqual(401);

    const view = (await f.call("POST", "/auth/view", f.teacher, { view: "STUDENT" })).json();
    const asStudent = { authorization: `Bearer ${view.token}` };
    expect((await f.call("GET", "/me/messages", asStudent)).statusCode).toBe(200);
    expect((await write(asStudent, "x")).statusCode).toBe(403);

    const a = await f.student(false);
    await f.call("POST", "/admin/staff", f.teacher, { userId: a.id, permissions: ["PAYMENTS"] });
    const denied = await f.call("GET", "/admin/messages", a.headers);
    expect(denied.statusCode).toBe(403);
    expect(denied.json()).toMatchObject({ code: ERROR_CODES.NO_PERMISSION });

    await f.prisma.user.update({ where: { id: s.id }, data: { isBlocked: true } });
    expect((await bot(s.telegramId, "x")).json()).toEqual({ status: "closed" });
    expect(await f.prisma.directMessage.count({ where: { userId: s.id } })).toBe(0);
  });
});
