import { randomBytes } from "node:crypto";
import type { MyPayment } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId = "";

beforeAll(async () => {
  f = await weeklyFixture();
  const data = { name: `Bir marta ${Date.now()}`, priceUzs: 200_000, durationDays: 30 };
  planId = (await f.prisma.plan.create({ data })).id;
});
afterAll(async () => {
  await f.cleanup();
  await f.prisma.plan.delete({ where: { id: planId } });
});

const key = () => randomBytes(16).toString("hex");
const pay = (userId: string, body: object) =>
  f.call("POST", `/admin/students/${userId}/cash-payments`, f.teacher, { planId, ...body });
const rows = (userId: string) =>
  Promise.all([
    f.prisma.payment.count({ where: { userId } }),
    f.prisma.subscription.count({ where: { userId } }),
  ]);

describe("naqd to'lov takrorlansa (T-420)", () => {
  it("BR-B09: bir kalit ketma-ket yoki bir vaqtda kelsa bitta to'lov, bitta davr va bitta xabar", async () => {
    const s = await f.student(false);
    const body = { amountUzs: 200_000, requestId: key() };
    const both = await Promise.all([pay(s.id, body), pay(s.id, body)]);
    const again = await pay(s.id, body);
    const ids = [...both, again].map((r) => [r.statusCode, r.json<MyPayment>().id]);
    expect(ids).toEqual(Array(3).fill([201, body.requestId]));
    expect(await rows(s.id)).toEqual([1, 1]);
    expect(f.messagesTo(s.telegramId).filter((m) => m.includes("Naqd toʻlovingiz"))).toHaveLength(1);
  });

  it("BR-B09: shu kalit boshqa summa yoki boshqa o'quvchi bilan kelsa 409, yangi kalit yozadi", async () => {
    const [s, other] = [await f.student(false), await f.student(false)];
    const requestId = key();
    await pay(s.id, { amountUzs: 200_000, requestId });
    const changed = await pay(s.id, { amountUzs: 150_000, requestId });
    expect(changed.statusCode).toBe(409);
    expect(changed.body).toContain("allaqachon yozilgan: 200 000 soʻm");
    expect((await pay(other.id, { amountUzs: 200_000, requestId })).statusCode).toBe(409);
    expect(await rows(other.id)).toEqual([0, 0]);
    expect((await pay(s.id, { amountUzs: 200_000, requestId: key() })).statusCode).toBe(201);
    expect(await rows(s.id)).toEqual([2, 2]);
    expect((await pay(s.id, { requestId: "qisqa" })).statusCode).toBe(400);
  });
});
