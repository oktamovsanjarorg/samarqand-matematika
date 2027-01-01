import { Prisma } from "@samarqand/db";
import type { TransferDownload, TransferFile } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { STAFF, seedEverything } from "./transfer-seed";
import { weeklyFixture } from "./weekly-fixture";

/**
 * T-417 (BR-E01): bazaning HAR jadvali va ustuni faylga tushishi. Ro'yxat Prisma sxemasidan olinadi: yangi jadval yoki
 * ustun qo'shilib, faylga ham, shu ro'yxatga ham kiritilmasa test yiqiladi
 */
const TABLES_OUT: Record<string, string> = {
  LoginToken: "kirish kodi",
  AuditLog: "amallar jurnali (texnik)",
  TrashItem: "axlat qutisi: ichidagi yozuvlar o'z varag'ida «Oʻchirilgan» bo'lib chiqadi",
  AppSetting: "texnik belgilar; ikki sozlama alohida testda",
};
/** Hamma jadvalda texnik ustunlar */
const COMMON = ["updatedAt", "order", "reminderStage", "announcedAt", "remindedAt", "notifiedAt", "formula"];
const COLUMNS_OUT: Record<string, string[]> = {
  // Ichki kalitlar: faylda o'quvchi User.id bilan, tarif nomi bilan yoziladi
  StudentProfile: ["id", "parentCode", "groupJoinedAt", "matchDeclinedAt", "claimedManualId"],
  ParentLink: ["id", "studentId"],
  Payment: ["planId", "receiptPath", "receiptHash"],
  Subscription: ["planId"],
  Attendance: ["id", "notifiedStatus", "notifiedHomework", "notifiedNote"],
  // Rasmning joyi va hajmi: rasmlar faylida (BR-E02)
  Broadcast: ["photo"],
  BroadcastPlan: ["photo"],
  QuickTest: ["pages"],
  SolutionPhoto: ["id", "path", "bytes"],
  TutorPhoto: ["id", "path", "bytes"],
  QuickDraftPhoto: ["id", "path", "bytes"],
  BroadcastDelivery: ["chatId", "messageId"],
  TutorMessage: ["provider"],
  // StaffSalary.paidAt bilan bir xil lahza; OfflineTest.groupId `data` da
  StaffSalary: ["createdAt"],
  QuickDraftReview: ["disagreedById", "disagreedAt", "doneAt"],
};

/** Fayldagi hamma qiymat; vaqtlar bir xil ko'rinishda */
function leaves(v: unknown, out = new Set<string>()): Set<string> {
  if (v instanceof Date) out.add(v.toISOString());
  else if (Array.isArray(v)) v.forEach((x) => leaves(x, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => leaves(x, out));
  else if (v !== null && v !== undefined) {
    const s = String(v);
    out.add(s);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) out.add(new Date(s).toISOString());
  }
  return out;
}

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let seed: Awaited<ReturnType<typeof seedEverything>>;
/** "Jadval.ustun" → shu yozuvdagi qiymatlar */
const expected = new Map<string, string[]>();
const empty: string[] = [];
const trashed: string[] = [];

const download = async (): Promise<TransferFile> => {
  const res = await f.call("POST", "/admin/transfer", f.teacher);
  expect(res.statusCode).toBe(200);
  return res.json<TransferDownload>().file;
};
const lost = (file: TransferFile, skip: string[] = []) => {
  const found = leaves(file);
  return [...expected].flatMap(([at, values]) =>
    skip.includes(at.split(".")[0] ?? "") || values.every((v) => found.has(v) || note(file, v)) ? [] : [at],
  );
};
/** To'lovning ikki izohi bitta katakda */
const note = (file: TransferFile, v: string) => file.payments.some((p) => p.note?.split("; ").includes(v));

beforeAll(async () => {
  f = await weeklyFixture();
  let n = 0;
  seed = await seedEverything(f.prisma, () => `broadcast/joyi-${Date.now()}-${n++}.png`);
  const mine = [seed.userId, seed.parentId, seed.groupId, seed.planId, ...trashedIds()];
  for (const m of Prisma.dmmf.datamodel.models) {
    if (TABLES_OUT[m.name]) continue;
    const table = f.prisma[(m.name[0]?.toLowerCase() + m.name.slice(1)) as "user"];
    const rows = (await table.findMany()) as unknown as Record<string, unknown>[];
    const own = rows.filter((r) => [...leaves(r)].some((v) => mine.includes(v) || v === seed.studentId));
    const row = m.name === "ExamTemplate" ? rows.at(-1) : (own[0] ?? (await child(m.name, rows)));
    for (const c of m.fields.filter((x) => x.kind !== "object")) expectColumn(m.name, c, row?.[c.name]);
  }
});
/** Bo'sh ustun alohida ro'yxatga, qolgani kutilgan qiymati bilan; xodim id si o'rnida faylda ismi turadi */
function expectColumn(table: string, c: { name: string; type: string }, v: unknown) {
  if ([...COMMON, ...(COLUMNS_OUT[table] ?? [])].includes(c.name)) return;
  const at = `${table}.${c.name}`;
  if (v === null || v === undefined || (Array.isArray(v) && !v.length)) empty.push(at);
  else if (STAFF.includes(c.name)) expected.set(at, [`Xodim ${c.name}`]);
  else if (c.type !== "Boolean") expected.set(at, [...leaves(v)]);
}
const trashedIds = () => [seed.courseId, seed.weeklyId, seed.mockId, seed.quickId, seed.paperId];
/** Javob, xabar, savol, dars: otasi orqali topiladi */
async function child(model: string, rows: Record<string, unknown>[]) {
  const { courseId, userId } = seed;
  const topic = await f.prisma.topic.findFirstOrThrow({ where: { courseId } });
  const where = { userId };
  const [a, b, c, d, chat] = await Promise.all([
    f.prisma.topicAttempt.findFirstOrThrow({ where }),
    f.prisma.weeklyAttempt.findFirstOrThrow({ where }),
    f.prisma.mockAttempt.findFirstOrThrow({ where }),
    f.prisma.quickAttempt.findFirstOrThrow({ where }),
    f.prisma.tutorChat.findFirstOrThrow({ where }),
  ]);
  const up = new Set([topic.id, a.id, b.id, c.id, d.id, chat.id]);
  const row = rows.find((r) => [r.topicId, r.attemptId, r.chatId].some((v) => up.has(String(v))));
  if (!row) throw new Error(`${model}: namunada yozuv yoʻq (transfer-seed.ts)`);
  return row;
}

afterAll(async () => {
  const people = [seed.userId, seed.parentId, ...seed.staff];
  await f.prisma.trashItem.deleteMany({ where: { entityId: { in: trashed } } });
  await f.prisma.broadcast.deleteMany({ where: { createdById: { in: seed.staff } } });
  await f.prisma.broadcastPlan.deleteMany({ where: { createdById: { in: seed.staff } } });
  await f.prisma.user.deleteMany({ where: { id: { in: people } } });
  await f.prisma.weeklyTest.deleteMany({ where: { id: seed.weeklyId } });
  await f.prisma.mockTest.deleteMany({ where: { id: seed.mockId } });
  await f.prisma.quickTest.deleteMany({ where: { id: seed.quickId } });
  await f.prisma.offlineTest.deleteMany({ where: { id: seed.paperId } });
  await f.prisma.examTemplate.deleteMany({ where: { name: { startsWith: "Shablon-" } } });
  await f.prisma.question.deleteMany({ where: { topic: { courseId: seed.courseId } } });
  await f.prisma.lesson.deleteMany({ where: { topic: { courseId: seed.courseId } } });
  await f.prisma.topic.deleteMany({ where: { courseId: seed.courseId } });
  await f.prisma.course.deleteMany({ where: { id: seed.courseId } });
  await f.prisma.group.deleteMany({ where: { id: seed.groupId } });
  await f.prisma.plan.deleteMany({ where: { id: seed.planId } });
  await f.cleanup();
});

describe("T-417 maʼlumotlar fayli toʻliqligi (BR-E01)", () => {
  it("BR-E01: har jadvalning har ustuni faylda", async () => {
    // Bo'sh ustun tekshirilmagan bo'lardi: namunada hammasi to'la turishi kerak
    expect(empty).toEqual([]);
    expect(expected.size).toBeGreaterThan(200);
    const file = await download();
    expect(lost(file)).toEqual([]);
    expect(JSON.stringify(file)).not.toMatch(/maxfiy|joyi-/);
  });

  it("BR-E01: oʻquvchi va testlar oʻchirilsa ham urinish, javob, oylik va kelmaganlik faylda qoladi", async () => {
    const urls = [`offline-tests/${seed.paperId}`, `quick-tests/${seed.quickId}`, `students/${seed.userId}`];
    trashed.push(seed.paperId, seed.quickId, seed.userId);
    for (const url of urls) {
      const res = await f.call("DELETE", `/admin/${url}`, f.teacher);
      expect([url, res.statusCode < 300]).toEqual([url, true]);
    }
    const file = await download();
    // Natija egasiz qoladi, o'quvchining guruhi esa oxirgi guruh bo'lib chiqadi: ikkalasi transfer-deleted testida
    expect(lost(file)).toEqual([]);
    const own = { studentId: seed.userId, deletedAt: expect.any(String) };
    expect(file.attempts.filter((a) => a.studentId === seed.userId).map((a) => a.kind)).toHaveLength(4);
    expect(file.attempts.find((a) => a.testId === seed.quickId)).toMatchObject({ ...own, kind: "QUICK" });
    expect(file.absences.find((a) => a.testId === seed.paperId)).toMatchObject(own);
    expect(file.salaries.find((s) => s.staffId === seed.userId)?.deletedAt).toBeTruthy();
  });

  it("BR-E01: bekor qilingan oylik, rejadagi eʼlon, dars va savol ham «Oʻchirilgan» belgisi bilan", async () => {
    const at = { createdAt: "2026-12-01T10:00:00.000Z" };
    const id = (x: string) => `${x}-${seed.userId}`;
    const salary = {
      id: id("oy"),
      staffId: seed.parentId,
      month: "2026-10",
      amountUzs: 5,
      paidAt: at.createdAt,
    };
    const plan = {
      ...at,
      id: id("reja"),
      text: "Bekor",
      audience: "all",
      appButton: true,
      sendAt: at.createdAt,
    };
    const topic = (await f.prisma.topic.findFirstOrThrow({ where: { courseId: seed.courseId } })).id;
    const row = { ...at, topicId: topic, updatedAt: at.createdAt, order: 9, isPublished: false };
    const lesson = { ...row, id: id("dars"), title: "Eski dars", body: "x", isFree: false };
    const question = { ...row, id: id("savol"), type: "WRITTEN", text: "Isbotlang", difficulty: 2 };
    const course = { ...at, id: id("kurs"), title: "Eski kurs", updatedAt: at.createdAt, order: 1 };
    const items = { Salary: { salary }, BroadcastPlan: { plan }, Lesson: lesson, Question: question };
    for (const [entity, data] of Object.entries({ ...items, Course: { ...course, isPublished: false } })) {
      const inner = "id" in data ? data : Object.values(data)[0];
      const entityId = (inner as { id: string }).id;
      trashed.push(entityId);
      await f.prisma.trashItem.create({ data: { entity, entityId, title: entity, data } });
    }
    const file = await download();
    const gone = { deletedAt: expect.any(String) };
    expect(file.salaries.find((x) => x.id === salary.id)).toMatchObject({ ...gone, amount: 5 });
    expect(file.plannedBroadcasts.find((x) => x.id === plan.id)).toMatchObject({ ...gone, text: "Bekor" });
    expect(file.lessons.find((x) => x.id === lesson.id)).toMatchObject({ ...gone, topicId: topic });
    expect(file.questions.find((x) => x.id === question.id)).toMatchObject({ ...gone, text: "Isbotlang" });
    expect(file.lessons.find((x) => x.id === course.id)).toMatchObject({ ...gone, course: "Eski kurs" });
  });

  it("BR-E01: sozlamadan boʻlimlar kiradi, karta raqami va taklif kodi kirmaydi", async () => {
    const rows = ["billing.card", "offline.sections", "billing.options"];
    const before = await f.prisma.appSetting.findMany({ where: { key: { in: rows } } });
    for (const key of rows) {
      const value = key === "billing.card" ? { number: "8600maxfiykarta" } : { belgi: key };
      await f.prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
    }
    const file = await download();
    await f.prisma.appSetting.deleteMany({ where: { key: { in: rows } } });
    await f.prisma.appSetting.createMany({
      data: before.map((x) => ({ key: x.key, value: x.value as Prisma.InputJsonValue })),
    });
    expect(file.settings.map((s) => s.key).sort()).toEqual(["billing.options", "offline.sections"]);
    expect(JSON.stringify(file)).not.toContain("8600maxfiykarta");
  });
});
