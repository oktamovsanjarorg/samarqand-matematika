import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { PrismaClient } from "@samarqand/db";
import type { AdminStudentRow } from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOT_TOKEN, createApp, loginAs, tgId } from "./helpers";

const prisma = new PrismaClient();
let app: NestFastifyApplication;
let teacher: { headers: Record<string, string>; telegramId: bigint };
const tgIds: bigint[] = [];
const KEY = { "x-internal-key": internalKey(BOT_TOKEN) };
const list = async (filter: string, q: string) =>
  (
    await app.inject({
      method: "GET",
      url: `/api/admin/students?filter=${filter}&q=${encodeURIComponent(q)}`,
      headers: teacher.headers,
    })
  ).json() as AdminStudentRow[];

beforeAll(async () => {
  app = await createApp();
  teacher = await loginAs(app, { groupless: true, owner: true });
  tgIds.push(teacher.telegramId);
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { telegramId: { in: tgIds } } });
  await prisma.$disconnect();
  await app.close();
});

describe("T-298: oʻquvchilar «Hammasi» va «Toʻlagan»", () => {
  it("bot /start bosganni yozadi; kalitsiz soʻrov rad etiladi", async () => {
    const id = BigInt(tgId());
    tgIds.push(id);
    const name = `Startchi${String(id)
      .slice(-5)
      .replace(/\d/g, (d) => "abcdefghij"[Number(d)] ?? "a")}`;
    const from = { id: Number(id), first_name: name };
    const denied = await app.inject({ method: "POST", url: "/api/internal/user-seen", payload: { from } });
    expect(denied.statusCode).toBe(401);
    const ok = await app.inject({
      method: "POST",
      url: "/api/internal/user-seen",
      headers: KEY,
      payload: { from },
    });
    // t1218: guruhsiz o'quvchiga /start javobida "guruhga qo'shilmagansiz" (member: false)
    expect(ok.json()).toEqual({ role: "STUDENT", panelUrl: null, member: false });
    // T-370: xodimga /start tugmasi panelni ochadi
    await prisma.user.update({ where: { telegramId: id }, data: { role: "ASSISTANT" } });
    const staff = await app.inject({
      method: "POST",
      url: "/api/internal/user-seen",
      headers: KEY,
      payload: { from },
    });
    expect(staff.json()).toEqual({
      role: "ASSISTANT",
      panelUrl: expect.stringMatching(/\/admin\/login$/),
      member: true,
    });
    await prisma.user.update({ where: { telegramId: id }, data: { role: "STUDENT" } });
    expect((await list("all", name)).map((r) => r.telegramName)).toEqual([name]);
    expect((await list("new", name)).length).toBe(1);
  });

  it("«Hammasi»da ota-ona ham chiqadi (role PARENT), boshqa filtrlarda yoʻq", async () => {
    const id = BigInt(tgId());
    tgIds.push(id);
    const name = `Otaxon${String(id)
      .slice(-5)
      .replace(/\d/g, (d) => "abcdefghij"[Number(d)] ?? "a")}`;
    await prisma.user.create({ data: { telegramId: id, firstName: name, role: "PARENT" } });
    const all = await list("all", name);
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ role: "PARENT", children: [] });
    expect(await list("unpaid", name)).toHaveLength(0);
  });

  it("«Toʻlagan»: faol obunasi bor qabul qilingan oʻquvchi", async () => {
    const s = await loginAs(app, { groupless: true });
    tgIds.push(s.telegramId);
    const u = await prisma.user.findUniqueOrThrow({ where: { telegramId: s.telegramId } });
    const name = `Tolagan ${String(s.telegramId)
      .slice(-5)
      .replace(/\d/g, (d) => "abcdefghij"[Number(d)] ?? "a")}ov`;
    await app.inject({
      method: "POST",
      url: "/api/me/name",
      headers: s.headers,
      payload: { fullName: name },
    });
    await prisma.studentProfile.update({ where: { userId: u.id }, data: { acceptedAt: new Date() } });
    expect(await list("paid", name)).toHaveLength(0);
    const plan = await prisma.plan.create({
      data: { name: `T298 ${u.id}`, priceUzs: 1000, durationDays: 30 },
    });
    await prisma.subscription.create({
      data: {
        userId: u.id,
        planId: plan.id,
        startsAt: new Date(),
        endsAt: new Date(Date.now() + 5 * 86_400_000),
      },
    });
    expect((await list("paid", name)).map((r) => r.id)).toEqual([u.id]);
    expect(await list("unpaid", name)).toHaveLength(0);
    await prisma.subscription.deleteMany({ where: { planId: plan.id } });
    await prisma.plan.delete({ where: { id: plan.id } });
  });
});
