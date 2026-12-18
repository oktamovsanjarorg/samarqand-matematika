import type { NestFastifyApplication } from "@nestjs/platform-fastify";
import { PrismaClient } from "@samarqand/db";
import type { AdminQuickTestDetail, QuickTargetsResult } from "@samarqand/shared";
import { internalKey } from "@samarqand/shared/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { TelegramFiles } from "../src/quick/telegram-files";
import { BOT_TOKEN, createApp, loginAs } from "./helpers";

const prisma = new PrismaClient();
let app: NestFastifyApplication;
let teacher: { headers: Record<string, string>; telegramId: bigint };
const tgIds: bigint[] = [];
const tests: string[] = [];
const KEY = { "x-internal-key": internalKey(BOT_TOKEN) };
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]);
const from = (tg: bigint) => ({ id: Number(tg), first_name: "X" });
const post = (url: string, payload: object, headers: Record<string, string> = KEY) =>
  app.inject({ method: "POST", url: `/api/internal/${url}`, headers, payload });
const detail = async (id: string) =>
  (
    await app.inject({ method: "GET", url: `/api/admin/quick-tests/${id}`, headers: teacher.headers })
  ).json<AdminQuickTestDetail>();

async function quickTest(title: string, sections: object[], questionCount: number) {
  const res = await app.inject({
    method: "POST",
    url: "/api/admin/quick-tests",
    headers: teacher.headers,
    payload: { title, questionCount, sections },
  });
  expect(res.statusCode).toBe(201);
  const id = res.json<{ id: string }>().id;
  tests.push(id);
  return id;
}

/** Yordamchi: berilgan huquqlar bilan */
async function assistant(permissions: ("TESTS" | "STUDENTS")[]) {
  const a = await loginAs(app);
  tgIds.push(a.telegramId);
  await prisma.user.update({ where: { telegramId: a.telegramId }, data: { role: "ASSISTANT", permissions } });
  return a;
}

beforeAll(async () => {
  app = await createApp();
  teacher = await loginAs(app, { owner: true });
  tgIds.push(teacher.telegramId);
});

afterAll(async () => {
  await prisma.quickTest.deleteMany({ where: { id: { in: tests } } });
  const users = await prisma.user.findMany({ where: { telegramId: { in: tgIds } }, select: { id: true } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users.map((u) => u.id) } } });
  await prisma.user.deleteMany({ where: { telegramId: { in: tgIds } } });
  await prisma.$disconnect();
  await app.close();
});

describe("T-342 bot: kalit yoki rasm → 'Qaysi testga biriktiray?'", () => {
  it("ruxsat yo'q: kalitsiz so'rov 401, o'quvchi va 'Testlar'siz yordamchi forbidden", async () => {
    const id = await quickTest("Ruxsat sinovi", [{ from: 1, to: 5, type: "choice" }], 5);
    const s = await loginAs(app);
    tgIds.push(s.telegramId);
    const other = await assistant(["STUDENTS"]);
    expect((await post("quick-targets", { from: from(s.telegramId), kind: "pages" }, {})).statusCode).toBe(
      401,
    );
    expect(
      (await post("quick-attach", { from: from(s.telegramId), testId: id, key: "abcda" }, {})).statusCode,
    ).toBe(401);
    for (const u of [s, other]) {
      expect((await post("quick-targets", { from: from(u.telegramId), kind: "pages" })).json()).toEqual({
        status: "forbidden",
      });
      const r = await post("quick-attach", { from: from(u.telegramId), testId: id, key: "abcda" });
      expect(r.json()).toEqual({ status: "forbidden" });
    }
    expect((await detail(id)).keyVersion).toBe(1);
  });

  const targets = async (tg: bigint, want: object) => {
    const r = (await post("quick-targets", { from: from(tg), ...want })).json<QuickTargetsResult>();
    return r.status === "ok" ? r.tests.map((t) => t.id) : r.status;
  };

  it("kalit: faqat savollar soni teng va hamma bo'limi variantli testlar, 'Testlar' huquqli yordamchiga ham", async () => {
    const fits = await quickTest("Mos kalit", [{ from: 1, to: 37, type: "choice" }], 37);
    const mixed = await quickTest(
      "Aralash",
      [
        { from: 1, to: 30, type: "choice" },
        { from: 31, to: 37, type: "numeric" },
      ],
      37,
    );
    const other = await quickTest("Boshqa son", [{ from: 1, to: 36, type: "choice" }], 36);
    const a = await assistant(["TESTS"]);
    const got = await targets(a.telegramId, { kind: "key", answers: 37 });
    expect(got).toContain(fits);
    expect(got).not.toContain(mixed);
    expect(got).not.toContain(other);
    const r = (await post("quick-targets", { from: from(a.telegramId), kind: "key", answers: 37 })).json();
    expect(r.tests[0]).toEqual({
      id: fits,
      title: "Mos kalit",
      questionCount: 37,
      pageCount: 0,
      keyMissing: 37,
    });
    // Mos test yo'q: bo'sh ro'yxat, bot hech narsa so'ramaydi
    expect(await targets(a.telegramId, { kind: "key", answers: 199 })).toEqual([]);
    expect(
      (await post("quick-targets", { from: from(a.telegramId), kind: "key", answers: 2 })).statusCode,
    ).toBe(400);
  });

  it("rasm: faqat nashr qilinmagan yangi qoralamalar", async () => {
    const draft = await quickTest("Qoralama", [{ from: 1, to: 5, type: "choice" }], 5);
    const old = await quickTest("Eski qoralama", [{ from: 1, to: 5, type: "choice" }], 5);
    await prisma.quickTest.update({
      where: { id: old },
      data: { createdAt: new Date(Date.now() - 8 * 86_400_000) },
    });
    const published = await quickTest("Nashr qilingan", [{ from: 1, to: 5, type: "choice" }], 5);
    await prisma.quickTest.update({ where: { id: published }, data: { publishedAt: new Date() } });
    const got = await targets(teacher.telegramId, { kind: "pages" });
    expect(got).toContain(draft);
    expect(got).not.toContain(old);
    expect(got).not.toContain(published);
  });

  it("BR-QT03: kalit saqlanadi, versiya oshadi, auditga tushadi", async () => {
    const id = await quickTest("Kalit sinovi", [{ from: 1, to: 5, type: "choice" }], 5);
    const r = await post("quick-attach", {
      from: from(teacher.telegramId),
      testId: id,
      key: "1-a 2-b 3-c 4-d 5-a",
    });
    expect(r.json()).toEqual({ status: "key", title: "Kalit sinovi", regraded: 0 });
    const d = await detail(id);
    expect(d.keyVersion).toBe(2);
    expect(d.key.map((k) => (k?.t === "choice" ? k.v[0] : null))).toEqual(["a", "b", "c", "d", "a"]);
    expect(await prisma.auditLog.count({ where: { action: "quick.key", entityId: id } })).toBe(1);
  });

  it("BR-QT06: soni mos bo'lmagan kalit saqlanmaydi, xato aytiladi", async () => {
    const id = await quickTest("Xato kalit", [{ from: 1, to: 6, type: "choice" }], 6);
    const r = await post("quick-attach", { from: from(teacher.telegramId), testId: id, key: "abcda" });
    expect(r.json()).toEqual({ status: "invalid", title: "Xato kalit", errors: ["6-savol javobi yoʻq"] });
    expect((await detail(id)).keyVersion).toBe(1);
    const gone = await post("quick-attach", { from: from(teacher.telegramId), testId: "yoq", key: "abcda" });
    expect(gone.json()).toEqual({ status: "missing" });
  });

  it("rasmlar sahifa bo'lib qo'shiladi; olib bo'lmagani sanaladi", async () => {
    const id = await quickTest("Rasm sinovi", [{ from: 1, to: 5, type: "choice" }], 5);
    const files = app.get(TelegramFiles);
    const spy = vi
      .spyOn(files, "download")
      .mockImplementation((fileId: string) =>
        Promise.resolve(fileId === "bad" ? Buffer.from("not image") : JPEG),
      );
    const r = await post("quick-attach", {
      from: from(teacher.telegramId),
      testId: id,
      fileIds: ["p1", "p2", "bad"],
    });
    expect(r.json()).toEqual({ status: "pages", title: "Rasm sinovi", added: 2, failed: 1, pageCount: 2 });
    expect(spy).toHaveBeenCalledTimes(3);
    expect((await detail(id)).pageCount).toBe(2);
    expect(await prisma.auditLog.count({ where: { action: "quick.pages", entityId: id } })).toBe(1);

    spy.mockResolvedValue(null);
    const none = await post("quick-attach", { from: from(teacher.telegramId), testId: id, fileIds: ["x"] });
    expect(none.json()).toMatchObject({ status: "invalid", errors: [expect.stringMatching(/Rasmni olib/)] });
    spy.mockRestore();
  });

  it("noto'g'ri so'rov 400: kalit ham, rasm ham yo'q", async () => {
    expect((await post("quick-attach", { from: from(teacher.telegramId), testId: "x" })).statusCode).toBe(
      400,
    );
  });
});
