import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sentDocuments } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(() => f.cleanup());

const XLSX = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(200)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(50)]);
const send = (headers: Record<string, string>, name: string, body: Buffer) =>
  f.app.inject({
    method: "POST",
    url: `/api/admin/me/file?name=${encodeURIComponent(name)}`,
    headers: { ...headers, "content-type": "application/octet-stream" },
    payload: body,
  });

describe("T-309 yuklab olingan fayl Telegram'ga", () => {
  it("ustozning o'z chatiga Excel va rasm, shu nom bilan", async () => {
    const before = sentDocuments.length;
    expect((await send(f.teacher, "Kechki davomat 2026-12.xlsx", XLSX)).statusCode).toBe(204);
    expect((await send(f.teacher, "Algebra Top 10.png", PNG)).statusCode).toBe(204);
    expect(sentDocuments.slice(before)).toEqual([
      {
        chatId: f.teacherTg,
        name: "Kechki davomat 2026-12.xlsx",
        bytes: XLSX.length,
        caption: "📎 Kechki davomat 2026-12.xlsx",
      },
      {
        chatId: f.teacherTg,
        name: "Algebra Top 10.png",
        bytes: PNG.length,
        caption: "📎 Algebra Top 10.png",
      },
    ]);
  });

  it("nomi yoki turi to'g'ri kelmasa 400: kengaytma baytlarga mos bo'lishi kerak", async () => {
    expect((await send(f.teacher, "virus.exe", XLSX)).statusCode).toBe(400);
    expect((await send(f.teacher, "jadval.xlsx", PNG)).statusCode).toBe(400);
    expect((await send(f.teacher, "../yo'l.xlsx", XLSX)).statusCode).toBe(400);
    expect((await send(f.teacher, "bo'sh.png", Buffer.alloc(0))).statusCode).toBe(400);
  });

  it("ruxsat yo'q: o'quvchi va ota-onaga 403, tokensiz 401", async () => {
    const s = await f.student();
    expect((await send(s.headers, "a.xlsx", XLSX)).statusCode).toBe(403);
    await f.prisma.user.update({ where: { id: s.id }, data: { role: "PARENT" } });
    expect((await send(s.headers, "a.xlsx", XLSX)).statusCode).toBe(403);
    expect((await send({}, "a.xlsx", XLSX)).statusCode).toBe(401);
  });
});
