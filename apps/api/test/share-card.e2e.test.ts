import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sentPhotos } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(() => f.cleanup());

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);
const share = (headers: Record<string, string>, body: Buffer, type = "image/jpeg") =>
  f.app.inject({
    method: "POST",
    url: "/api/me/share-card",
    headers: { ...headers, "content-type": type },
    payload: body,
  });

describe("Natija kartasi botga (T-194)", () => {
  it("o'quvchining o'z chatiga rasm, izohda bot havolasi", async () => {
    const s = await f.student();
    const before = sentPhotos.length;
    expect((await share(s.headers, JPEG)).statusCode).toBe(204);
    expect(sentPhotos.slice(before)).toEqual([
      { chatId: s.telegramId, bytes: JPEG.length, caption: expect.stringContaining("https://t.me/") },
    ]);
  });

  it("JPEG bo'lmasa yoki juda katta bo'lsa 400; ustoz va ota-onaga 403", async () => {
    const s = await f.student();
    const png = Buffer.concat([Buffer.from([137, 80, 78, 71]), Buffer.alloc(10)]);
    expect((await share(s.headers, png, "image/png")).statusCode).toBe(400);
    expect((await share(s.headers, Buffer.concat([JPEG, Buffer.alloc(600_000)]))).statusCode).toBe(400);
    expect((await share(f.teacher, JPEG)).statusCode).toBe(403);
    const parent = await f.student(false);
    await f.prisma.user.update({ where: { id: parent.id }, data: { role: "PARENT" } });
    expect((await share(parent.headers, JPEG)).statusCode).toBe(403);
  });

  it("bot yeta olmasa 409 BOT_UNREACHABLE (sabab o'quvchiga ko'rinadi)", async () => {
    const s = await f.student();
    await f.prisma.user.update({ where: { id: s.id }, data: { telegramId: null } });
    const res = await share(s.headers, JPEG);
    await f.prisma.user.update({ where: { id: s.id }, data: { telegramId: s.telegramId } });
    expect(res.statusCode).toBe(409);
    expect(res.json().code).toBe("BOT_UNREACHABLE");
  });
});
