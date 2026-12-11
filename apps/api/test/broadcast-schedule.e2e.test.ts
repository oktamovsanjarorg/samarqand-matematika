import type { BroadcastLogRow, ScheduledBroadcastRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BroadcastScheduleService } from "../src/broadcast/broadcast-schedule.service";
import { FULL_ASSISTANT } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let groupId: string;
const HOUR = 3_600_000;
beforeAll(async () => {
  f = await weeklyFixture();
  groupId = (await f.prisma.group.create({ data: { name: "Reja eʼlon guruhi" } })).id;
});
afterAll(async () => {
  await f.prisma.broadcastPlan.deleteMany({ where: { groupId } });
  await f.prisma.auditLog.deleteMany({ where: { action: "broadcast.send", entityId: groupId } });
  await f.prisma.broadcast.deleteMany({ where: { groupId } });
  await f.prisma.group.delete({ where: { id: groupId } });
  await f.cleanup();
});

const plan = (body: object, headers: Record<string, string> = f.teacher) =>
  f.call("POST", "/admin/broadcast/scheduled", headers, body);
const list = async () =>
  (await f.call("GET", "/admin/broadcast/scheduled", f.teacher)).json() as ScheduledBroadcastRow[];
const at = (ms: number) => new Date(Date.now() + ms).toISOString();

describe("rejalashtirilgan eʼlon (T-289)", () => {
  it("vaqti kelganda bir marta yuboriladi, ro'yxatdan chiqadi va tarixga tushadi", async () => {
    const s = await f.student();
    await f.prisma.studentProfile.update({
      where: { userId: s.id },
      data: { groupId, acceptedAt: new Date() },
    });
    const text = `Ertaga test ${Date.now()}`;
    const res = await plan({ text, audience: "students", groupId, appButton: false, sendAt: at(2 * HOUR) });
    expect(res.statusCode).toBe(201);
    const row = res.json() as ScheduledBroadcastRow;
    expect(row).toMatchObject({ text, audience: "students", groupName: "Reja eʼlon guruhi" });
    expect((await list()).some((r) => r.id === row.id)).toBe(true);

    const ticker = f.app.get(BroadcastScheduleService);
    expect(await ticker.tick(new Date(Date.now() + HOUR))).toBe(0);
    expect(f.messagesTo(s.telegramId)).toEqual([]);
    expect(await ticker.tick(new Date(Date.now() + 3 * HOUR))).toBeGreaterThanOrEqual(1);
    expect(f.messagesTo(s.telegramId)).toEqual([`📢 <b>Ustozdan eʼlon</b>\n\n${text}`]);
    await ticker.tick(new Date(Date.now() + 4 * HOUR));
    expect(f.messagesTo(s.telegramId)).toHaveLength(1);
    expect((await list()).some((r) => r.id === row.id)).toBe(false);
    const history = (await f.call("GET", "/admin/broadcast", f.teacher)).json() as BroadcastLogRow[];
    expect(history.some((h) => h.text === text)).toBe(true);
  });

  it("o'tgan vaqt va 30 kundan keyin rad etiladi; bekor qilingan e'lon yuborilmaydi", async () => {
    const base = { text: "Salom", audience: "all", groupId };
    expect((await plan({ ...base, sendAt: at(-HOUR) })).statusCode).toBe(400);
    expect((await plan({ ...base, sendAt: at(31 * 24 * HOUR) })).statusCode).toBe(400);
    expect((await plan({ ...base, sendAt: "ertaga" })).statusCode).toBe(400);
    const row = (await plan({ ...base, sendAt: at(HOUR) })).json() as ScheduledBroadcastRow;
    expect((await f.call("DELETE", `/admin/broadcast/scheduled/${row.id}`, f.teacher)).statusCode).toBe(204);
    expect((await f.call("DELETE", `/admin/broadcast/scheduled/${row.id}`, f.teacher)).statusCode).toBe(404);
    expect((await list()).some((r) => r.id === row.id)).toBe(false);
  });

  it("ruxsat yo'q: yordamchi va o'quvchi e'lonni rejalashtira, ko'ra va bekor qila olmaydi", async () => {
    const row = (
      await plan({ text: "Salom", audience: "all", groupId, sendAt: at(HOUR) })
    ).json() as ScheduledBroadcastRow;
    const helper = await f.student(false);
    await f.prisma.user.update({ where: { id: helper.id }, data: FULL_ASSISTANT });
    const pupil = await f.student();
    for (const h of [helper.headers, pupil.headers]) {
      expect(
        (await plan({ text: "x", audience: "all", groupId: null, sendAt: at(HOUR) }, h)).statusCode,
      ).toBe(403);
      expect((await f.call("GET", "/admin/broadcast/scheduled", h)).statusCode).toBe(403);
      expect((await f.call("DELETE", `/admin/broadcast/scheduled/${row.id}`, h)).statusCode).toBe(403);
    }
  });
});
