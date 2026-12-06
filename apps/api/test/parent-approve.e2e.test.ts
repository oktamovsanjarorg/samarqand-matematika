import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { PrismaClient } from "@samarqand/db";
import { parentApproveData, parseParentApprove } from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOT_TOKEN, createApp, loginAs, sentMessages, tgId } from "./helpers";

const prisma = new PrismaClient();
let app: NestFastifyApplication;
let teacher: { headers: Record<string, string>; telegramId: bigint };
const tgIds: bigint[] = [];
const KEY = { "x-internal-key": internalKey(BOT_TOKEN) };
const post = (url: string, headers: Record<string, string>, payload: object = {}) =>
  app.inject({ method: "POST", url: `/api${url}`, headers, payload });
const approve = (tg: bigint | number, linkId: string, headers: Record<string, string> = KEY) =>
  post("/internal/parent-approve", headers, { from: { id: Number(tg), first_name: "X" }, linkId });

/** O'quvchi va unga so'rov yuborgan ota-ona; ustozga ketgan xabar bilan */
async function request() {
  const s = await loginAs(app);
  tgIds.push(s.telegramId);
  const tg = Number(s.telegramId);
  await post("/me/name", s.headers, { fullName: "Tugma Farzand" });
  const { code } = (await post("/internal/parent-code", KEY, { from: { id: tg, first_name: "O" } })).json();
  const parent = { id: tgId(), first_name: "Tugma", last_name: "Ota" };
  tgIds.push(BigInt(parent.id));
  const before = sentMessages.length;
  await post("/internal/parent-link", KEY, {
    code,
    from: parent,
    contact: { phone_number: `99893${String(parent.id).slice(-7)}`, user_id: parent.id },
  });
  const msg = sentMessages.slice(before).find((m) => m.chatId === teacher.telegramId);
  const link = await prisma.parentLink.findFirstOrThrow({
    where: { parent: { telegramId: BigInt(parent.id) } },
  });
  return { student: s, parent, msg, linkId: link.id };
}

beforeAll(async () => {
  app = await createApp();
  teacher = await loginAs(app, { owner: true });
  tgIds.push(teacher.telegramId);
});

afterAll(async () => {
  const users = await prisma.user.findMany({ where: { telegramId: { in: tgIds } }, select: { id: true } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users.map((u) => u.id) } } });
  await prisma.user.deleteMany({ where: { telegramId: { in: tgIds } } });
  await prisma.$disconnect();
  await app.close();
});

describe("T-305 ota-ona so'rovini botdan tasdiqlash", () => {
  it("ustozga ketgan so'rov xabarida Tasdiqlash tugmasi, panel havolasi ham qoladi", async () => {
    const { msg, linkId } = await request();
    expect(msg?.button?.url).toMatch(/parents/);
    expect(msg?.choices).toEqual([[{ text: "✅ Tasdiqlash", data: parentApproveData(linkId) }]]);
    expect(parseParentApprove(parentApproveData(linkId))).toBe(linkId);
    expect(parseParentApprove("pa:BAD!")).toBeNull();
  });

  it("BR-S09: tugma bosilsa tasdiqlanadi, auditga yoziladi, ota-ona va farzandga xabar boradi", async () => {
    const { parent, student, linkId } = await request();
    const before = sentMessages.length;
    const res = await approve(teacher.telegramId, linkId);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "done", parent: "Tugma Ota", student: "Tugma Farzand" });
    expect((await prisma.parentLink.findUniqueOrThrow({ where: { id: linkId } })).status).toBe("APPROVED");
    const audit = await prisma.auditLog.findFirst({ where: { action: "parent.approve", entityId: linkId } });
    expect(audit).not.toBeNull();
    const chats = sentMessages.slice(before).map((m) => m.chatId);
    expect(chats).toEqual(expect.arrayContaining([BigInt(parent.id), student.telegramId]));
    expect((await approve(teacher.telegramId, linkId)).json()).toMatchObject({
      status: "already",
      current: "APPROVED",
    });
  });

  it("ruxsat yo'q: o'quvchi yoki ota-ona bossa forbidden, kalitsiz 401, so'rov o'zgarmaydi", async () => {
    const { parent, student, linkId } = await request();
    expect((await approve(student.telegramId, linkId)).json()).toEqual({ status: "forbidden" });
    expect((await approve(parent.id, linkId)).json()).toEqual({ status: "forbidden" });
    expect((await approve(teacher.telegramId, linkId, {})).statusCode).toBe(401);
    expect((await prisma.parentLink.findUniqueOrThrow({ where: { id: linkId } })).status).toBe("PENDING");
    expect((await approve(teacher.telegramId, "yoq")).json()).toEqual({ status: "missing" });
  });
});
