import type { BroadcastDeliveryRow, BroadcastLogRow, ScheduledBroadcastRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BroadcastScheduleService } from "../src/broadcast/broadcast-schedule.service";
import { FULL_ASSISTANT, removedPosts, sentPosts } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let groupId: string;
beforeAll(async () => {
  f = await weeklyFixture();
  groupId = (await f.prisma.group.create({ data: { name: "Boy eʼlon guruhi" } })).id;
});
afterAll(async () => {
  await f.prisma.broadcast.deleteMany({ where: { groupId } });
  await f.prisma.broadcastPlan.deleteMany({ where: { groupId } });
  await f.prisma.user.deleteMany({ where: { telegramId: null, student: { groupId } } });
  await f.prisma.group.delete({ where: { id: groupId } });
  await f.cleanup();
});

const PNG = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(32)]);
const upload = (headers: Record<string, string>, body = PNG) =>
  f.app.inject({
    method: "POST",
    url: "/api/admin/broadcast/photo",
    headers: { ...headers, "content-type": "image/png" },
    payload: body,
  });
const call = (path: string, body?: object, h: Record<string, string> = f.teacher) =>
  f.call("POST", `/admin/broadcast${path}`, h, body);
const history = async () => (await f.call("GET", "/admin/broadcast", f.teacher)).json() as BroadcastLogRow[];
async function member(fullName: string) {
  const s = await f.student();
  await f.prisma.studentProfile.update({
    where: { userId: s.id },
    data: { groupId, fullName, acceptedAt: new Date() },
  });
  return s;
}

describe("boy e'lon (T-362)", () => {
  it("BR-N01, BR-N02: rasm bir marta yuklanadi, har kimga o'z ismi; yetmagani ko'rinadi; qaytarib olinadi", async () => {
    const [a, b] = [await member("Anvar <A>"), await member("Botir")];
    await f.prisma.user.create({
      data: { firstName: "Q", student: { create: { fullName: "Botsiz", groupId, acceptedAt: new Date() } } },
    });
    const { photo } = (await upload(f.teacher)).json() as { photo: string };
    const before = sentPosts.length;
    const text = "Salom, {ism}! **Ertaga** dars __yoʻq__";
    const body = { text, photo, audience: "students", groupId, dryRun: false };
    expect((await call("", body)).json()).toEqual({ recipients: 3, sent: 2, offBot: 1 });
    expect(f.messagesTo(a.telegramId).at(-1)).toContain(
      "Salom, Anvar &lt;A&gt;! <b>Ertaga</b> dars <i>yoʻq</i>",
    );
    expect(f.messagesTo(b.telegramId).at(-1)).toContain("Salom, Botir!");
    const mine = sentPosts.slice(before);
    expect(mine.map((p) => p.photo).sort()).toEqual(["file", "upload"]);

    const row = (await history()).find((r) => r.photo === photo);
    expect(row).toMatchObject({ recipients: 3, sent: 2, canRecall: true, recalledAt: null });
    const url = `/admin/broadcast/${row?.id}/deliveries`;
    const who = (await f.call("GET", url, f.teacher)).json() as BroadcastDeliveryRow[];
    expect(who.map((w) => [w.name, w.ok])).toEqual([
      ["Botsiz", false],
      ["Anvar <A>", true],
      ["Botir", true],
    ]);
    const img = await f.call("GET", `/admin/broadcast/photo/${photo}`, f.teacher);
    expect(img.headers["content-type"]).toBe("image/png");

    expect((await call(`/${row?.id}/recall`)).json()).toEqual({ removed: 2, failed: 0 });
    for (const m of mine) expect(removedPosts).toContainEqual({ chatId: m.chatId, messageId: m.messageId });
    expect((await history()).find((r) => r.id === row?.id)).toMatchObject({ canRecall: false });
    expect((await call(`/${row?.id}/recall`)).statusCode).toBe(400);
  });

  it("BR-N02: 48 soatdan oshgan e'lon qaytarib olinmaydi", async () => {
    const old = await f.prisma.broadcast.create({
      data: { text: "Eski", audience: "all", groupId, createdAt: new Date(Date.now() - 49 * 3_600_000) },
    });
    expect((await call(`/${old.id}/recall`)).statusCode).toBe(400);
    expect((await call("/yoq/recall")).statusCode).toBe(404);
  });

  it("sinov faqat ustozning o'ziga boradi va tarixga tushmaydi", async () => {
    const count = await f.prisma.broadcast.count();
    const before = sentPosts.length;
    expect((await call("/test", { text: "Sinov {ism}" })).json()).toEqual({ sent: true });
    expect(sentPosts.slice(before).map((p) => p.chatId)).toEqual([f.teacherTg]);
    expect(f.messagesTo(f.teacherTg).at(-1)).not.toContain("{ism}");
    expect(await f.prisma.broadcast.count()).toBe(count);
  });

  it("rejalashtirilgan e'lon rasmi bilan ketadi", async () => {
    const s = await member("Rejali");
    const { photo } = (await upload(f.teacher)).json() as { photo: string };
    const sendAt = new Date(Date.now() + 3_600_000).toISOString();
    const row = (
      await call("/scheduled", { text: "Reja {ism}", photo, audience: "students", groupId, sendAt })
    ).json() as ScheduledBroadcastRow;
    expect(row.photo).toBe(photo);
    const before = sentPosts.length;
    await f.app.get(BroadcastScheduleService).tick(new Date(Date.now() + 7_200_000));
    expect(f.messagesTo(s.telegramId).at(-1)).toContain("Reja Rejali");
    expect(sentPosts.slice(before).some((p) => p.photo === "upload")).toBe(true);
  });

  it("noto'g'ri rasm va uzun matn rad etiladi", async () => {
    expect((await upload(f.teacher, Buffer.alloc(40))).statusCode).toBe(400);
    const photo = "00000000-0000-0000-0000-000000000000.jpg";
    const base = { audience: "all", groupId, dryRun: false };
    expect((await call("", { ...base, text: "x", photo })).statusCode).toBe(404);
    expect((await call("", { ...base, text: "x", photo: "../../etc/passwd" })).statusCode).toBe(400);
    expect((await call("", { ...base, text: "a".repeat(801), photo })).statusCode).toBe(400);
    expect((await call("", { ...base, text: "{ism}".repeat(4) })).statusCode).toBe(400);
  });

  it("ruxsat yo'q: e'lonning hamma amali faqat ustozda", async () => {
    const helper = await f.student(false);
    await f.prisma.user.update({ where: { id: helper.id }, data: FULL_ASSISTANT });
    for (const [h, code] of [
      [helper.headers, 403],
      [(await f.student()).headers, 403],
      [{} as Record<string, string>, 401],
    ] as const) {
      expect((await upload(h)).statusCode).toBe(code);
      expect((await call("/test", { text: "x" }, h)).statusCode).toBe(code);
      expect((await call("/x/recall", {}, h)).statusCode).toBe(code);
      expect((await f.call("GET", "/admin/broadcast/x/deliveries", h)).statusCode).toBe(code);
      expect((await f.call("GET", "/admin/broadcast/photo/x.jpg", h)).statusCode).toBe(code);
    }
  });
});
