import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { PrismaClient } from "@samarqand/db";
import { newStudentMerge, parseNewStudentMerge, type StudentBulkResult } from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOT_TOKEN, createApp, loginAs, sentMessages } from "./helpers";

const prisma = new PrismaClient();
let app: NestFastifyApplication;
let teacher: { headers: Record<string, string>; telegramId: bigint };
let groupId = "";
let otherGroupId = "";
const tgIds: bigint[] = [];
const manualIds: string[] = [];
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
const merge = (tg: bigint, studentId: string, manualId: string) =>
  post("/internal/student-merge", KEY, { from: { id: Number(tg), first_name: "X" }, studentId, manualId });
/** Har ishga tushishda boshqa: ism so'zi faqat harflardan, telefon 77 + 7 raqam */
const word = () =>
  Array.from({ length: 7 }, () => "abdefgilmnoprstuvz"[Math.floor(Math.random() * 18)]).join("");
const phone9 = () => `77${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;

/** Ustoz qo'lda kiritgan o'quvchi (Telegram'siz, qabul qilingan, guruhda) */
async function manual(name: string, group: string = groupId) {
  const res = await post("/admin/students/bulk", teacher.headers, {
    text: `${name}, ${phone9()}`,
    groupId: group,
  });
  const id = (res.json() as StudentBulkResult).created[0]?.id ?? "";
  manualIds.push(id);
  return id;
}

/** Botdan kelgan yangi o'quvchi: boshqa telefon bilan, shuning uchun BR-S07 avtomatik bog'lamaydi */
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

beforeAll(async () => {
  app = await createApp();
  teacher = await loginAs(app, { groupless: true, owner: true });
  tgIds.push(teacher.telegramId);
  const res = await post("/admin/groups", teacher.headers, { name: `T-221 guruhi ${word()}` });
  groupId = (res.json() as { id: string }).id;
  const other = await post("/admin/groups", teacher.headers, { name: `T-251 boshqa ${word()}` });
  otherGroupId = (other.json() as { id: string }).id;
});

afterAll(async () => {
  const users = await prisma.user.findMany({ where: { telegramId: { in: tgIds } }, select: { id: true } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users.map((u) => u.id) } } });
  await prisma.user.deleteMany({ where: { id: { in: manualIds }, telegramId: null } });
  await prisma.user.deleteMany({ where: { telegramId: { in: tgIds } } });
  await prisma.group.deleteMany({ where: { id: { in: [groupId, otherGroupId] } } });
  await prisma.$disconnect();
  await app.close();
});

describe("T-221 yangi o'quvchini qo'lda kiritilgan yozuvga birlashtirish", () => {
  it("BR-S10, T-276: o'xshash ism xabarda; har o'xshash yozuvga \"🔗 Shu\" tugmasi, keyin guruhlar", async () => {
    const tag = word();
    const manualId = await manual(`Usmonov Sardorbek ${tag}`);
    const before = to(teacher.telegramId).length;
    const s = await newStudent(`Sardor Usmanov ${tag}`);
    const msg = to(teacher.telegramId).slice(before)[0];
    if (!msg?.choices) throw new Error("xabar yoki tugmalar yo'q");
    expect(msg.html).toContain(`• Usmonov Sardorbek ${tag} (`);
    expect(msg.html).toContain("«🔗» ni bosing");
    expect(msg.html).not.toContain("avtomatik");
    const flat = msg.choices.flat();
    expect(flat[0]).toEqual({
      text: expect.stringMatching(/^🔗 Shu: Usmonov Sardorbek/),
      data: newStudentMerge(s.id, manualId),
    });
    expect(flat.some((c) => c.data.endsWith(groupId))).toBe(true);
    expect(flat.at(-1)?.text).toBe("👤 Guruhsiz");
    expect(parseNewStudentMerge(newStudentMerge("a", "b"))).toEqual({ studentId: "a", manualId: "b" });
  });

  it("BR-S10, T-276: guruh tanlansa o'xshash yozuv bo'lsa ham birlashmaydi, oddiy qabul qilinadi", async () => {
    const tag = word();
    const manualId = await manual(`Nazarov Javohir ${tag}`);
    const s = await newStudent(`Javohir Nazarov ${tag}`);
    expect((await pick(teacher.telegramId, s.id, groupId)).json()).toMatchObject({ status: "done" });
    const p = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: s.id } });
    expect(p).toMatchObject({ fullName: `Javohir Nazarov ${tag}`, groupId });
    expect(await prisma.user.count({ where: { id: manualId } })).toBe(1);
  });

  it("BR-S10, T-276: panelda o'xshash yozuvlar ko'rinadi; qabul birlashtirmaydi; \"Shu o'quvchi\" birlashtiradi", async () => {
    const tag = word();
    const manualId = await manual(`Sobirova Madina ${tag}`);
    const s = await newStudent(`Madina Sobirova ${tag}`);
    const similar = await app.inject({
      method: "GET",
      url: `/api/admin/students/${s.id}/similar`,
      headers: teacher.headers,
    });
    expect(similar.json()).toEqual([
      expect.objectContaining({ id: manualId, fullName: `Sobirova Madina ${tag}` }),
    ]);

    const res = await post(`/admin/students/${s.id}/merge`, teacher.headers, { manualId });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ name: `Sobirova Madina ${tag}`, group: expect.any(String) });
    const p = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: s.id } });
    expect(p).toMatchObject({ fullName: `Sobirova Madina ${tag}`, groupId });
    expect(p.acceptedAt).not.toBeNull();
    expect(await prisma.user.count({ where: { id: manualId } })).toBe(0);
    expect((await post(`/admin/students/${s.id}/merge`, teacher.headers, { manualId })).statusCode).toBe(404);

    const other = await manual(`Abdullayev Sherzod ${tag}`);
    const plain = await newStudent(`Sherzod Abdullayev ${tag}`);
    const r2 = await post(`/admin/students/${plain.id}/accept`, teacher.headers, { groupId });
    expect(r2.json()).toMatchObject({ id: plain.id, groupName: expect.any(String) });
    expect(await prisma.user.count({ where: { id: other } })).toBe(1);
  });

  it("BR-S10, T-276: ruxsat yo'q: o'quvchi o'xshashlarni ko'rmaydi va birlashtira olmaydi (403)", async () => {
    const tag = word();
    const manualId = await manual(`Toshmatov Aziz ${tag}`);
    const s = await newStudent(`Aziz Toshmatov ${tag}`);
    const get = await app.inject({
      method: "GET",
      url: `/api/admin/students/${s.id}/similar`,
      headers: s.headers,
    });
    expect(get.statusCode).toBe(403);
    expect((await post(`/admin/students/${s.id}/merge`, s.headers, { manualId })).statusCode).toBe(403);
    expect(await prisma.user.count({ where: { id: manualId } })).toBe(1);
  });

  it("T-390, BR-B03: ikkala hisobda to'langan kunlar qo'shiladi (30 + 30 = 60), ustma-ust tushmaydi", async () => {
    const tag = word();
    const manualId = await manual(`Rahimova Zilola ${tag}`);
    const s = await newStudent(`Zilola Rahimova ${tag}`);
    const plan = await prisma.plan.create({ data: { name: `T-390 ${tag}`, priceUzs: 1, durationDays: 30 } });
    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();
    // Ikkalasi ham shu oy uchun to'lagan: kecha boshlangan 30 kunlik davr (29 kun qolgan)
    for (const userId of [manualId, s.id])
      await prisma.subscription.create({
        data: { userId, planId: plan.id, startsAt: new Date(now - day), endsAt: new Date(now + 29 * day) },
      });
    // Uchinchisi: qo'lda kiritilganda kelajakdagi, ustma-ust tushmaydigan davr o'zgarmaydi
    const later = { startsAt: new Date(now + 100 * day), endsAt: new Date(now + 130 * day) };
    await prisma.subscription.create({ data: { userId: manualId, planId: plan.id, ...later } });

    expect((await post(`/admin/students/${s.id}/merge`, teacher.headers, { manualId })).statusCode).toBe(200);
    const subs = await prisma.subscription.findMany({
      where: { userId: s.id },
      orderBy: { startsAt: "asc" },
    });
    const days = (d: Date) => Math.round((d.getTime() - now) / day);
    expect(subs.map((x) => [days(x.startsAt), days(x.endsAt)])).toEqual([
      [-1, 29],
      [29, 58],
      [100, 130],
    ]);
    await prisma.subscription.deleteMany({ where: { planId: plan.id } });
    await prisma.plan.delete({ where: { id: plan.id } });
  });

  it("BR-S10, T-251: o'quvchi o'zi panel orqali qabul qila olmaydi (403)", async () => {
    const s = await newStudent(`Ozi Qabul ${word()}`);
    expect((await post(`/admin/students/${s.id}/accept`, s.headers, { groupId })).statusCode).toBe(403);
  });

  it("BR-S10: boshqa odam (faqat ismi bir xil) taklif qilinmaydi", async () => {
    const tag = word();
    await manual(`Karimov Ali ${tag}`);
    const before = to(teacher.telegramId).length;
    await newStudent(`Valiyev Ali ${tag}`);
    const msg = to(teacher.telegramId).slice(before)[0];
    expect(msg?.html).not.toContain("Birlashtirish");
    expect(msg?.choices?.flat().some((c) => c.data.startsWith("nm:"))).toBe(false);
  });

  it("BR-S10: tugma bosilsa ustoz yozgan ism, guruh va qabul o'tadi, yozuv o'chadi, audit va xabar", async () => {
    const tag = word();
    const manualId = await manual(`Rahimova Mohinur ${tag}`);
    const s = await newStudent(`Mohinur Raximova ${tag}`);
    const sent = to(s.telegramId).length;
    const res = await merge(teacher.telegramId, s.id, manualId);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: "done", name: `Rahimova Mohinur ${tag}` });
    const p = await prisma.studentProfile.findUniqueOrThrow({ where: { userId: s.id } });
    expect(p).toMatchObject({ fullName: `Rahimova Mohinur ${tag}`, groupId });
    expect(p.acceptedAt).not.toBeNull();
    expect(await prisma.user.count({ where: { id: manualId } })).toBe(0);
    const audit = await prisma.auditLog.findFirst({ where: { action: "student.merge", entityId: s.id } });
    expect(audit?.data).toEqual({ from: manualId });
    expect(to(s.telegramId).length).toBe(sent + 1);
    // Ikkinchi xodim keyin bossa: yozuv yo'q
    expect((await merge(teacher.telegramId, s.id, manualId)).json()).toEqual({ status: "missing" });
  });

  it("BR-S10: ruxsat yo'q: kalitsiz 401, o'quvchi va begona forbidden, yozuv joyida", async () => {
    const tag = word();
    const manualId = await manual(`Tursunov Bekzod ${tag}`);
    const s = await newStudent(`Bekzod Tursunov ${tag}`);
    const body = { from: { id: 1, first_name: "X" }, studentId: s.id, manualId };
    expect((await post("/internal/student-merge", {}, body)).statusCode).toBe(401);
    expect((await merge(s.telegramId, s.id, manualId)).json()).toEqual({ status: "forbidden" });
    expect((await merge(9_000_000_002n, s.id, manualId)).json()).toEqual({ status: "forbidden" });
    expect(await prisma.user.count({ where: { id: manualId } })).toBe(1);
  });

  it("BR-S10: Telegram'li yozuvni yoki o'quvchi o'rniga yozuvni birlashtirib bo'lmaydi; noto'g'ri tana 400", async () => {
    const a = await newStudent(`Birinchi Oquvchi ${word()}`);
    const b = await newStudent(`Ikkinchi Oquvchi ${word()}`);
    const manualId = await manual(`Qodirov Jasur ${word()}`);
    expect((await merge(teacher.telegramId, a.id, b.id)).json()).toEqual({ status: "missing" });
    expect((await merge(teacher.telegramId, manualId, manualId)).json()).toEqual({ status: "missing" });
    expect(await prisma.user.count({ where: { id: { in: [b.id, manualId] } } })).toBe(2);
    expect((await post("/internal/student-merge", KEY, { studentId: a.id })).statusCode).toBe(400);
  });
});
