import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { PrismaClient } from "@samarqand/db";
import { newStudentPick, parseNewStudentPick } from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { StudentPickService } from "../src/students/student-pick.service";
import { BOT_TOKEN, createApp, loginAs, sentMessages } from "./helpers";

const prisma = new PrismaClient();
let app: NestFastifyApplication;
let teacher: { headers: Record<string, string>; telegramId: bigint };
let groupId = "";
const tgIds: bigint[] = [];
const KEY = { "x-internal-key": internalKey(BOT_TOKEN) };
const post = (url: string, headers: Record<string, string>, payload: object = {}) =>
  app.inject({ method: "POST", url: `/api${url}`, headers, payload });
const to = (chatId: bigint) => sentMessages.filter((m) => m.chatId === chatId);
const pick = (tg: bigint, studentId: string, group: string | null) =>
  post("/internal/student-pick", KEY, {
    from: { id: Number(tg), first_name: "X" },
    studentId,
    groupId: group,
  });

/** Ism va telefonni to'ldirgan yangi o'quvchi (ustozga xabar ketadi) */
async function newStudent(name: string) {
  const s = await loginAs(app, { groupless: true });
  tgIds.push(s.telegramId);
  const tg = Number(s.telegramId);
  await post("/me/name", s.headers, { fullName: name });
  await post("/internal/user-phone", KEY, {
    from: { id: tg, first_name: "U" },
    contact: { phone_number: `99890${String(tg).slice(-7)}`, user_id: tg },
  });
  const u = await prisma.user.findUniqueOrThrow({ where: { telegramId: s.telegramId } });
  return { ...s, id: u.id };
}

const profile = (userId: string) => prisma.studentProfile.findUniqueOrThrow({ where: { userId } });

beforeAll(async () => {
  app = await createApp();
  teacher = await loginAs(app, { groupless: true, owner: true });
  tgIds.push(teacher.telegramId);
  // "0" bilan: tugmalar nom bo'yicha saralanadi, boshqa testlarning guruhlaridan oldin turadi
  const res = await post("/admin/groups", teacher.headers, { name: "0 T-196 guruhi" });
  groupId = (res.json() as { id: string }).id;
});

afterAll(async () => {
  const users = await prisma.user.findMany({ where: { telegramId: { in: tgIds } }, select: { id: true } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users.map((u) => u.id) } } });
  await prisma.user.deleteMany({ where: { telegramId: { in: tgIds } } });
  await prisma.group.deleteMany({ where: { id: groupId } });
  await prisma.$disconnect();
  await app.close();
});

describe("T-196 yangi o'quvchi xabarida guruh tanlash", () => {
  it("BR-S04: xabarda faol guruhlar va 'Guruhsiz' tugmasi, panel havolasi saqlanadi", async () => {
    const before = to(teacher.telegramId).length;
    const s = await newStudent("Guruh Tanlovchi");
    const msg = to(teacher.telegramId).slice(before)[0];
    expect(msg?.button?.url).toMatch(/\/students$/);
    const choices = (msg?.choices ?? []).flat();
    expect(choices).toContainEqual({ text: "👥 0 T-196 guruhi", data: newStudentPick(s.id, groupId) });
    expect(choices.at(-1)).toEqual({ text: "👤 Guruhsiz", data: newStudentPick(s.id, null) });
    for (const c of choices) expect(parseNewStudentPick(c.data)?.studentId).toBe(s.id);
  });

  it("BR-S03: tugma bosilsa qabul qilinadi, guruhga qo'shiladi, auditga va o'quvchiga boradi", async () => {
    const s = await newStudent("Qabul Qilinuvchi");
    const res = await pick(teacher.telegramId, s.id, groupId);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "done", name: "Qabul Qilinuvchi", group: "0 T-196 guruhi" });
    const p = await profile(s.id);
    expect(p.acceptedAt).not.toBeNull();
    expect(p.groupId).toBe(groupId);
    const audit = await prisma.auditLog.findFirst({ where: { action: "student.accept", entityId: s.id } });
    expect(audit?.data).toEqual({ groupId });
    expect(to(s.telegramId).length).toBeGreaterThan(0);

    // Ikkinchi xodim keyin bossa: o'zgarmaydi, kim qayerga qo'shilgani aytiladi
    const again = await pick(teacher.telegramId, s.id, null);
    expect(again.json()).toEqual({ status: "already", name: "Qabul Qilinuvchi", group: "0 T-196 guruhi" });
    expect((await profile(s.id)).groupId).toBe(groupId);
  });

  it("Guruhsiz tugmasi: qabul qilinadi, guruhsiz qoladi", async () => {
    const s = await newStudent("Onlayn Oquvchi");
    expect((await pick(teacher.telegramId, s.id, null)).json()).toMatchObject({
      status: "done",
      group: null,
    });
    const p = await profile(s.id);
    expect(p.acceptedAt).not.toBeNull();
    expect(p.groupId).toBeNull();
  });

  it("ruxsat yo'q: kalitsiz 401, xodim bo'lmagan Telegram hisobi forbidden", async () => {
    const s = await newStudent("Begona Bosuvchi");
    const noKey = await post(
      "/internal/student-pick",
      {},
      { from: { id: 1, first_name: "X" }, studentId: s.id, groupId },
    );
    expect(noKey.statusCode).toBe(401);
    // Xabar boshqa joyga uzatilsa ham o'quvchining o'zi yoki notanish odam qabul qila olmaydi
    expect((await pick(s.telegramId, s.id, groupId)).json()).toEqual({ status: "forbidden" });
    expect((await pick(9_000_000_001n, s.id, groupId)).json()).toEqual({ status: "forbidden" });
    expect((await profile(s.id)).acceptedAt).toBeNull();
  });

  it("o'quvchi yoki guruh topilmasa missing, noto'g'ri tana 400", async () => {
    const s = await newStudent("Yoq Guruhli");
    expect((await pick(teacher.telegramId, "cnotexist0000000000000000", null)).json()).toEqual({
      status: "missing",
    });
    expect((await pick(teacher.telegramId, s.id, "cnotexist0000000000000000")).json()).toEqual({
      status: "missing",
    });
    expect((await profile(s.id)).acceptedAt).toBeNull();
    expect((await post("/internal/student-pick", KEY, { studentId: s.id })).statusCode).toBe(400);
  });
});

describe("T-197 /yangi: qabul kutayotganlar xodimga qayta yuboriladi", () => {
  const pending = (tg: bigint, headers: Record<string, string> = KEY) =>
    post("/internal/pending-students", headers, { from: { id: Number(tg), first_name: "X" } });

  it("har biri guruh tugmalari bilan, qabul qilinganlar yo'q", async () => {
    const t0 = (await pending(teacher.telegramId)).json() as { total: number };
    const a = await newStudent("Kutayotgan Birinchi");
    const b = await newStudent("Kutayotgan Ikkinchi");
    await pick(teacher.telegramId, b.id, groupId);

    const before = to(teacher.telegramId).length;
    const res = (await pending(teacher.telegramId)).json() as { status: string; sent: number; total: number };
    expect(res.status).toBe("ok");
    expect(res.total).toBe(t0.total + 1);
    expect(res.sent).toBe(Math.min(res.total, 30));
    const cards = to(teacher.telegramId).slice(before);
    expect(cards).toHaveLength(res.sent);
    for (const c of cards) expect(c.choices?.flat().at(-1)?.text).toBe("👤 Guruhsiz");
    expect(cards.some((c) => c.html.includes("Kutayotgan Ikkinchi"))).toBe(false);
    if (res.total <= 30) {
      const card = cards.find((c) => c.html.includes("<b>Kutayotgan Birinchi</b>"));
      expect(card?.choices?.flat()).toContainEqual({
        text: "👥 0 T-196 guruhi",
        data: newStudentPick(a.id, groupId),
      });
    }
  });

  it("ruxsat yo'q: kalitsiz 401, o'quvchi forbidden va unga hech narsa ketmaydi", async () => {
    const s = await newStudent("Buyruq Bosuvchi");
    expect((await pending(s.telegramId, {})).statusCode).toBe(401);
    const before = to(s.telegramId).length;
    expect((await pending(s.telegramId)).json()).toEqual({ status: "forbidden" });
    expect(to(s.telegramId).length).toBe(before);
  });

  it("T-254: 12 dan ko'p guruh ham tushib qolmaydi; qatorda ikkitadan, oxirida 'Guruhsiz'", async () => {
    // "0 " bilan: nom bo'yicha boshqa testlarning guruhlaridan oldin turadi
    const extra = await prisma.$transaction(
      Array.from({ length: 13 }, (_, i) =>
        prisma.group.create({
          data: { name: `0 T-254 ${String(i).padStart(2, "0")}` },
          select: { id: true },
        }),
      ),
    );
    try {
      const s = await newStudent("Koʻp Guruhli");
      const choices = await app.get(StudentPickService).choices(s.id);
      const texts = choices.flat().map((c) => c.text);
      for (let i = 0; i < 13; i++) expect(texts).toContain(`👥 0 T-254 ${String(i).padStart(2, "0")}`);
      expect(choices.slice(0, -1).every((row) => row.length <= 2)).toBe(true);
      expect(choices.at(-1)).toEqual([{ text: "👤 Guruhsiz", data: newStudentPick(s.id, null) }]);
    } finally {
      await prisma.group.deleteMany({ where: { id: { in: extra.map((g) => g.id) } } });
    }
  });
});
