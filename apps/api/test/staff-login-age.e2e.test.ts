import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { signInitData } from "@samarqand/shared/server";
import { PrismaClient } from "@samarqand/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BOT_TOKEN, createApp, OWNER, tgId } from "./helpers";

let app: NestFastifyApplication;
const prisma = new PrismaClient();
const ids: number[] = [];
beforeAll(async () => {
  app = await createApp();
});
afterAll(async () => {
  const where = { telegramId: { in: ids.map(BigInt) } };
  await prisma.auditLog.deleteMany({ where: { actor: where } });
  await prisma.user.deleteMany({ where });
  await prisma.$disconnect();
  await app.close();
});

/** Ikki soat oldin imzolangan initData bilan kirish */
async function loginTwoHoursLater(owner: boolean) {
  const id = tgId();
  ids.push(id);
  const user = { id, first_name: "Kirish", ...(owner ? { username: OWNER } : {}) };
  const authDate = String(Math.floor(Date.now() / 1000) - 2 * 3600);
  const initData = signInitData({ auth_date: authDate, user: JSON.stringify(user) }, BOT_TOKEN);
  return app.inject({ method: "POST", url: "/api/auth/telegram", payload: { initData } });
}

describe("xodim kirishining muddati (T-393, BR-A06)", () => {
  it("BR-A06: ruxsat yo'q: 1 soatdan eski initData bilan xodim token olmaydi", async () => {
    const res = await loginTwoHoursLater(true);
    expect(res.statusCode).toBe(401);
    expect(res.json()).not.toHaveProperty("token");
  });

  it("BR-A06: o'quvchi uchun muddat o'zgarmaydi", async () => {
    expect((await loginTwoHoursLater(false)).statusCode).toBe(200);
  });
});
