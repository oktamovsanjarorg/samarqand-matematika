import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BroadcastScheduleService } from "../src/broadcast/broadcast-schedule.service";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(() => f.cleanup());

describe("takror bosish va yuborilmay qolgan e'lon (T-424)", () => {
  it("BR-S03: «Qabul qilish» ikki marta bosilsa xabar bitta, birinchi qabul vaqti o'zgarmaydi", async () => {
    const s = await f.student(false, true);
    const accept = () => f.call("POST", `/admin/students/${s.id}/accept`, f.teacher);
    const both = await Promise.all([accept(), accept()]);
    expect(both.map((r) => r.statusCode)).toEqual([200, 200]);
    const where = { where: { userId: s.id } };
    const { acceptedAt } = await f.prisma.studentProfile.findUniqueOrThrow(where);
    expect(acceptedAt).not.toBeNull();
    expect((await accept()).statusCode).toBe(200);
    expect((await f.prisma.studentProfile.findUniqueOrThrow(where)).acceptedAt).toEqual(acceptedAt);
    expect(f.messagesTo(s.telegramId)).toHaveLength(1);
  });

  it("BR-C07: guruhi o'chgan rejali e'lon yuborilmaydi, matni axlat qutisida qoladi", async () => {
    const text = `Qolib ketgan ${Date.now()}`;
    const plan = await f.prisma.broadcastPlan.create({
      data: { text, audience: "all", groupId: "yoq", groupIds: ["yoq"], sendAt: new Date(Date.now() - 1000) },
    });
    await f.app.get(BroadcastScheduleService).tick(new Date());
    expect(await f.prisma.broadcastPlan.count({ where: { id: plan.id } })).toBe(0);
    const where = { entity: "BroadcastPlan", entityId: plan.id };
    const item = await f.prisma.trashItem.findFirstOrThrow({ where });
    expect(item).toMatchObject({ title: text, data: { plan: { text } } });
    await f.prisma.trashItem.delete({ where: { id: item.id } });
  });
});
