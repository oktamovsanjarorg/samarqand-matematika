import { TRANSFER_FORMAT, transferFile, type TransferCounts, type TransferDownload } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FULL_ASSISTANT, sentDocuments, tgId } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId = "";
let testId = "";
beforeAll(async () => {
  f = await weeklyFixture();
  const plan = { name: "Koʻchirish tarifi", priceUzs: 500_000, durationDays: 30 };
  planId = (await f.prisma.plan.create({ data: plan })).id;
});
afterAll(async () => {
  await f.prisma.offlineTest.deleteMany({ where: { id: testId } });
  await f.prisma.subscription.deleteMany({ where: { planId } });
  await f.prisma.payment.deleteMany({ where: { planId } });
  await f.prisma.plan.deleteMany({ where: { id: planId } });
  await f.cleanup();
});

const DAY = new Date("2026-12-07T00:00:00Z");
const download = async () => {
  const res = await f.call("POST", "/admin/transfer", f.teacher);
  expect(res.statusCode).toBe(200);
  return res.json<TransferDownload>();
};

/** O'quvchi: ota-ona, ikki to'lov (biri rad etilgan), davomat, test natijasi va yozishma */
async function filled() {
  const s = await f.pupil();
  const p = await f.student(false, true);
  await f.prisma.user.update({ where: { id: p.id }, data: { role: "PARENT" } });
  const profile = await f.prisma.studentProfile.update({
    where: { userId: s.id },
    data: { fullName: "Koʻchirish Sinovi", discountPct: 10, parentCode: `maxfiy-kod-${s.id}` },
  });
  const groupId = profile.groupId ?? "";
  const link = { parentId: p.id, studentId: profile.id, phone: "+998900000001" };
  await f.prisma.parentLink.create({ data: { ...link, status: "APPROVED" } });
  const pay = { userId: s.id, planId, amountUzs: 450_000, method: "CASH" as const };
  const ok = await f.prisma.payment.create({
    data: { ...pay, status: "APPROVED", payerNote: "maxfiy-izoh", receiptPath: "maxfiy-chek.jpg" },
  });
  await f.prisma.payment.create({ data: { ...pay, status: "REJECTED" } });
  const span = { startsAt: DAY, endsAt: new Date("2027-01-07T00:00:00Z") };
  await f.prisma.subscription.create({ data: { userId: s.id, planId, paymentId: ok.id, ...span } });
  await f.prisma.attendance.create({
    data: { userId: s.id, groupId, date: DAY, status: "LATE", homework: "PARTIAL", note: "Daftari yoʻq" },
  });
  await f.prisma.directMessage.create({ data: { userId: s.id, text: "maxfiy-xabar", direction: "IN" } });
  const row = { line: 1, name: "Q", answers: "cw", correct: 1, wrong: 1, blank: 0, percent: 50, score: 1 };
  const t = await f.prisma.offlineTest.create({
    data: {
      ...{ title: "Sinov 1", date: DAY, format: "matrix", questionCount: 2, rasch: {}, scaleMax: 2 },
      publishedAt: DAY,
      results: { create: { ...row, userId: s.id } },
    },
  });
  testId = t.id;
  return { s, p, groupId, payId: ok.id };
}

describe("T-408 Ustoz platformasi uchun fayl (BR-E01)", () => {
  it("BR-E01: faqat ustozda: to'liq huquqli yordamchi, o'quvchi, ota-ona 403, tokensiz 401", async () => {
    const s = await f.student(false);
    for (const method of ["GET", "POST"] as const) {
      for (const data of [FULL_ASSISTANT, { role: "STUDENT" as const }, { role: "PARENT" as const }]) {
        await f.prisma.user.update({ where: { id: s.id }, data });
        expect((await f.call(method, "/admin/transfer", s.headers)).statusCode).toBe(403);
      }
      expect((await f.call(method, "/admin/transfer", {})).statusCode).toBe(401);
    }
    expect(await f.prisma.auditLog.count({ where: { actorId: s.id, action: "transfer.download" } })).toBe(0);
  });

  it("BR-E01: hamma yozuv Ustoz kutgan shaklda, sir va yozishmalarsiz", async () => {
    const { s, p, groupId, payId } = await filled();
    const { name, file } = await download();
    expect(name).toMatch(/^ustoz-platforma-\d{4}-\d{2}-\d{2}\.json$/);
    expect(file.format).toBe(TRANSFER_FORMAT);
    expect(transferFile.strict().parse(file)).toEqual(file);
    expect(file.groups.find((g) => g.id === groupId)).toMatchObject({ isActive: true, priceUzs: null });
    expect(file.students.find((x) => x.id === s.id)).toMatchObject({
      ...{ telegramId: String(s.telegramId), fullName: "Koʻchirish Sinovi", accepted: true },
      ...{ access: "AUTO", groupId, discountPct: 10, discountUzs: null, isBlocked: false },
    });
    expect(file.parents.filter((x) => x.studentId === s.id)).toEqual([
      expect.objectContaining({ id: p.id, telegramId: String(p.telegramId), phone: "+998900000001" }),
    ]);
    const pays = file.payments.filter((x) => x.studentId === s.id);
    expect(pays).toEqual([expect.objectContaining({ id: payId, amount: 450_000, method: "CASH" })]);
    expect(new Date(pays[0]?.startsAt ?? "")).toEqual(DAY);
    expect(file.attendance.filter((x) => x.studentId === s.id)).toEqual([
      {
        ...{ studentId: s.id, groupId, date: "2026-12-07", status: "LATE" },
        ...{ homework: "PARTIAL", note: "Daftari yoʻq" },
      },
    ]);
    expect(file.results.filter((x) => x.studentId === s.id)).toEqual([
      expect.objectContaining({ title: "Sinov 1", date: "2026-12-07", correct: 1, questions: 2 }),
    ]);
    expect(JSON.stringify(file)).not.toContain("maxfiy");
  });

  it("BR-E01: sonlar faylniki bilan bir xil; begona va yozuvsiz guruhsiz sanalmaydi", async () => {
    const read = async () => (await f.call("GET", "/admin/transfer", f.teacher)).json<TransferCounts>();
    const before = await read();
    await f.student(false, true);
    const empty = await f.student(false);
    await f.prisma.studentProfile.update({ where: { userId: empty.id }, data: { groupId: null } });
    expect(await read()).toEqual(before);
    await f.pupil();
    const after = await read();
    expect(after).toEqual({ ...before, students: before.students + 1 });
    expect((await download()).counts).toEqual(after);
  });

  it("BR-E01: har yuklash jurnalda (faqat sonlar), sonlarni ko'rish esa yozilmaydi", async () => {
    const teacher = await f.prisma.user.findUniqueOrThrow({ where: { telegramId: f.teacherTg } });
    const where = { actorId: teacher.id, action: "transfer.download" };
    const before = await f.prisma.auditLog.count({ where });
    await f.call("GET", "/admin/transfer", f.teacher);
    const { counts } = await download();
    const rows = await f.prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" } });
    expect(rows).toHaveLength(before + 1);
    expect(rows[0]).toMatchObject({ entity: "Transfer", data: counts });
  });

  it("fayl ustozning o'z chatiga boradi, boshqa JSON qabul qilinmaydi", async () => {
    const { name, file } = await download();
    const send = (body: string) =>
      f.app.inject({
        method: "POST",
        url: `/api/admin/me/file?name=${name}`,
        headers: { ...f.teacher, "content-type": "application/octet-stream" },
        payload: Buffer.from(body),
      });
    expect((await send(JSON.stringify(file))).statusCode).toBe(204);
    expect(sentDocuments.at(-1)).toMatchObject({ chatId: f.teacherTg, name });
    expect((await send(JSON.stringify({ id: tgId() }))).statusCode).toBe(400);
  });
});
