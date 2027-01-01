import { PHOTO_PART_BYTES, type TransferDownload, type TransferPhotos } from "@samarqand/shared";
import { strFromU8, unzipSync } from "fflate";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MediaStore, type MediaFolder } from "../src/storage/media-store";
import { splitPhotos } from "../src/transfer/transfer-photos.service";
import { FULL_ASSISTANT, TEST_MEDIA_DIR, sentBodies, sentDocuments } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

interface Manifest {
  format: string;
  exportedAt: string;
  part: number;
  parts: number;
  total: number;
  items: {
    file: string | null;
    kind: string;
    id: string | null;
    n: number;
    chatId: string | null;
    sha256: string | null;
    bytes: number;
    deletedAt: string | null;
  }[];
}

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId = "";
const trash: string[] = [];
const broadcasts: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
  const plan = { name: "Rasm tarifi", priceUzs: 500_000, durationDays: 30 };
  planId = (await f.prisma.plan.create({ data: plan })).id;
});
afterAll(async () => {
  await f.prisma.trashItem.deleteMany({ where: { entityId: { in: trash } } });
  await f.prisma.broadcast.deleteMany({ where: { id: { in: broadcasts } } });
  await f.prisma.payment.deleteMany({ where: { planId } });
  await f.prisma.plan.deleteMany({ where: { id: planId } });
  await f.cleanup();
});

const image = (bytes = 300) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(bytes)]);
const save = async (folder: MediaFolder, body: Buffer) => {
  const id = randomUUID();
  return { id, body, path: await f.app.get(MediaStore).save(folder, id, body, "jpg") };
};
const plan = async () => (await f.call("GET", "/admin/transfer/photos", f.teacher)).json<TransferPhotos>();
const part = (n: number, at: string, to: "chat" | "file", headers = f.teacher) =>
  f.call("POST", `/admin/transfer/photos/${n}`, headers, { at, to });

/** Hamma qism yuklanadi: fayllar va ro'yxatlar */
async function everything() {
  const p = await plan();
  const files: Record<string, Uint8Array> = {};
  const lists: Manifest[] = [];
  for (let n = 1; n <= p.parts; n++) {
    const res = await part(n, p.at, "file");
    expect(res.statusCode).toBe(200);
    expect(res.rawPayload.length).toBeLessThanOrEqual(PHOTO_PART_BYTES);
    const { "rasmlar.json": list, ...rest } = unzipSync(res.rawPayload);
    Object.assign(files, rest);
    lists.push(JSON.parse(strFromU8(list ?? new Uint8Array())) as Manifest);
  }
  return { plan: p, files, lists, items: lists.flatMap((l) => l.items) };
}

/** AI suhbatdagi rasm, yuborilmagan rasm, chek (fayli yo'q) va e'lon rasmi */
async function filled() {
  const s = await f.pupil();
  const [ai, loose, poster] = [await save("tutor", image()), await save("tutor", image()), image()];
  const messages = { create: { role: "USER" as const, text: "Mana rasm" } };
  const chat = await f.prisma.tutorChat.create({
    data: { userId: s.id, mode: "FREE", messages },
    include: { messages: true },
  });
  const messageId = chat.messages[0]?.id ?? "";
  const row = { chatId: chat.id, bytes: 304 };
  await f.prisma.tutorPhoto.create({ data: { ...row, id: ai.id, path: ai.path, messageId } });
  await f.prisma.tutorPhoto.create({ data: { ...row, id: loose.id, path: loose.path } });
  const pay = await f.prisma.payment.create({
    data: { userId: s.id, planId, amountUzs: 5, status: "APPROVED", receiptPath: "receipts/yoqolgan.jpg" },
  });
  const photo = (await save("broadcast", poster)).path.replace("broadcast/", "");
  const b = await f.prisma.broadcast.create({ data: { text: "Eʼlon", audience: "all", photo } });
  broadcasts.push(b.id);
  return { s, ai, loose, poster, chatId: chat.id, messageId, payId: pay.id, broadcastId: b.id };
}

describe("T-418 rasmlar fayli (BR-E02)", () => {
  it("BR-E02: faqat ustozda: yordamchi, oʻquvchi, ota-ona 403, tokensiz 401; jurnalga ham tushmaydi", async () => {
    const s = await f.student(false);
    const { at } = await plan();
    for (const data of [FULL_ASSISTANT, { role: "STUDENT" as const }, { role: "PARENT" as const }]) {
      await f.prisma.user.update({ where: { id: s.id }, data });
      expect((await f.call("GET", "/admin/transfer/photos", s.headers)).statusCode).toBe(403);
      for (const to of ["chat", "file"] as const)
        expect((await part(1, at, to, s.headers)).statusCode).toBe(403);
    }
    expect((await f.call("GET", "/admin/transfer/photos", {})).statusCode).toBe(401);
    expect((await part(1, at, "file", {} as typeof f.teacher)).statusCode).toBe(401);
    expect(await f.prisma.auditLog.count({ where: { actorId: s.id, action: "transfer.photos" } })).toBe(0);
  });

  it("BR-E02: har rasm Exceldagi yozuv id siga bogʻlangan, baytlari buzilmagan", async () => {
    const x = await filled();
    const { plan: p, files, lists, items } = await everything();
    expect(items).toHaveLength(p.count);
    for (const l of lists)
      expect(l).toMatchObject({ format: "skd-rasmlar/1", exportedAt: p.at, parts: p.parts, total: p.count });
    const find = (kind: string, id: string) => items.filter((i) => i.kind === kind && i.id === id);
    expect(find("ai", x.messageId)).toEqual([
      expect.objectContaining({ file: `ai/${x.messageId}.jpg`, n: 1, chatId: x.chatId, deletedAt: null }),
    ]);
    expect(Buffer.from(files[`ai/${x.messageId}.jpg`] ?? []).equals(x.ai.body)).toBe(true);
    expect(Buffer.from(files[`elon/${x.broadcastId}.jpg`] ?? []).equals(x.poster)).toBe(true);
    // Xabari yuborilmagan rasm suhbatga bog'lanadi
    expect(items.find((i) => i.file === `ai/${x.loose.id}.jpg`)).toMatchObject({
      id: null,
      chatId: x.chatId,
    });
    // Fayli diskda yo'q: yozuvi qoladi, yuklash to'xtamaydi
    expect(find("chek", x.payId)).toMatchObject([{ file: null, bytes: 0, sha256: null }]);
    expect(p.missing).toBeGreaterThan(0);
    for (const i of items.filter((y) => y.file)) {
      const body = files[i.file ?? ""] ?? new Uint8Array();
      expect(createHash("sha256").update(body).digest("hex")).toBe(i.sha256);
      expect(body.length).toBe(i.bytes);
    }
    expect(JSON.stringify(lists)).not.toMatch(/tutor\/|receipts\/|broadcast\//);

    // Excel tomoni: shu id'lar va shu ro'yxat
    const { file } = (await f.call("POST", "/admin/transfer", f.teacher)).json<TransferDownload>();
    expect(file.aiMessages.find((m) => m.id === x.messageId)).toMatchObject({
      photo: true,
      chatId: x.chatId,
    });
    expect(file.broadcasts.find((b) => b.id === x.broadcastId)?.photo).toBe(true);
    expect(file.payments.find((y) => y.id === x.payId)?.receipt).toBe(true);
    const names = new Set(file.photos.map((y) => y.file));
    expect(items.flatMap((i) => (i.file && !names.has(i.file) ? [i.file] : []))).toEqual([]);
  });

  it("BR-E02: oʻchirilgan oʻquvchining rasmi ham kiradi, «oʻchirilgan» belgisi bilan", async () => {
    const x = await filled();
    trash.push(x.s.id);
    expect((await f.call("DELETE", `/admin/students/${x.s.id}`, f.teacher)).statusCode).toBeLessThan(300);
    const { files, items } = await everything();
    expect(items.filter((i) => i.id === x.messageId)).toMatchObject([{ deletedAt: expect.any(String) }]);
    expect(Buffer.from(files[`ai/${x.messageId}.jpg`] ?? []).equals(x.ai.body)).toBe(true);
    expect(items.filter((i) => i.id === x.payId)).toHaveLength(1);
  });

  it("BR-E02: bot faqat ustozning oʻz chatiga yuboradi, jurnalga yoziladi, serverda fayl qolmaydi", async () => {
    await filled();
    const p = await plan();
    sentDocuments.length = 0;
    expect((await part(1, p.at, "chat")).statusCode).toBe(204);
    expect(sentDocuments).toHaveLength(1);
    const [doc] = sentDocuments;
    expect(doc?.chatId).toBe(f.teacherTg);
    expect(doc?.name).toMatch(/^rasmlar-\d{4}-\d{2}-\d{2}-1\.zip$/);
    expect(Object.keys(unzipSync(sentBodies.at(-1) ?? new Uint8Array()))).toContain("rasmlar.json");
    expect((await readdir(tmpdir())).filter((n) => n.startsWith("rasmlar-"))).toEqual([]);
    const teacher = await f.prisma.user.findUniqueOrThrow({ where: { telegramId: f.teacherTg } });
    const where = { actorId: teacher.id, action: "transfer.photos" };
    const log = await f.prisma.auditLog.findFirst({ where, orderBy: { createdAt: "desc" } });
    expect(log).toMatchObject({ entity: "Transfer", data: { part: 1, parts: p.parts, to: "chat" } });
  });

  it("BR-E02: yoʻq qism 404, notoʻgʻri soʻrov 400; keyin kelgan rasm boʻlinishni siljitmaydi", async () => {
    const { s } = await filled();
    const p = await plan();
    expect((await part(p.parts + 1, p.at, "file")).statusCode).toBe(404);
    expect((await part(0, p.at, "file")).statusCode).toBe(404);
    expect((await part(1, "kecha", "file")).statusCode).toBe(400);
    const late = await save("tutor", image());
    const photo = { id: late.id, path: late.path, bytes: 1, createdAt: new Date(Date.now() + 60_000) };
    await f.prisma.tutorChat.create({ data: { userId: s.id, mode: "FREE", photos: { create: photo } } });
    const { "rasmlar.json": list } = unzipSync((await part(1, p.at, "file")).rawPayload);
    expect(strFromU8(list ?? new Uint8Array())).not.toContain(late.id);
  });

  it("BR-E02: qismlar chegaradan oshmaydi, tartib saqlanadi, hech narsa tushib qolmaydi", async () => {
    const sizes = [7, 9, 5, 11, 0, 17, 1].map((mb, i) => ({ i, size: mb ? mb * 1024 * 1024 : null }));
    const parts = splitPhotos(sizes);
    expect(parts.flat()).toEqual(sizes);
    for (const list of parts)
      expect(list.reduce((n, x) => n + (x.size ?? 0), 0)).toBeLessThanOrEqual(PHOTO_PART_BYTES);
    expect(parts.length).toBe(4);
    expect(splitPhotos([])).toEqual([]);
    await rm(join(TEST_MEDIA_DIR, "receipts", "yoqolgan.jpg"), { force: true });
  });
});
