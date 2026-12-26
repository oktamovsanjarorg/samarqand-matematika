import type { TrashRow } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FULL_ASSISTANT } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

/** T-412: hech narsa butunlay o'chmaydi: o'chir → axlat qutisi → tikla → ma'lumot joyida */
let f: Awaited<ReturnType<typeof weeklyFixture>>;
let planId: string;
const groupIds: string[] = [];
const quickIds: string[] = [];
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]);
const tag = String(Date.now());

beforeAll(async () => {
  f = await weeklyFixture();
  planId = (
    await f.prisma.plan.create({ data: { name: `T-412 ${tag}`, priceUzs: 200_000, durationDays: 30 } })
  ).id;
});
afterAll(async () => {
  await f.prisma.quickTest.deleteMany({ where: { id: { in: quickIds } } });
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await f.prisma.payment.deleteMany({ where: { planId } });
  await f.prisma.subscription.deleteMany({ where: { planId } });
  await f.cleanup();
});

const upload = (url: string, headers: Record<string, string>) =>
  f.app.inject({
    method: "POST",
    url: `/api${url}`,
    headers: { ...headers, "content-type": "image/jpeg" },
    payload: JPEG,
  });

async function remove(url: string, headers = f.teacher) {
  expect((await f.call("DELETE", url, headers)).statusCode).toBeLessThan(300);
}
const item = async (entity: string, entityId?: string) =>
  f.prisma.trashItem.findFirstOrThrow({
    where: { entity, ...(entityId ? { entityId } : {}) },
    orderBy: { deletedAt: "desc" },
  });
const restore = (id: string, headers = f.teacher) => f.call("POST", `/admin/trash/${id}/restore`, headers);
async function back(entity: string, entityId?: string) {
  const res = await restore((await item(entity, entityId)).id);
  expect(res.json()).toMatchObject({ entity });
}

async function group(name: string) {
  const g = (await f.call("POST", "/admin/groups", f.teacher, { name: `${name} ${tag}` })).json();
  groupIds.push(g.id);
  return g.id as string;
}

/** Nashr qilingan tez test, o'quvchining topshirgan urinishi va qoralama rasmi */
async function quick() {
  const res = await f.call("POST", "/admin/quick-tests", f.teacher, {
    title: `Tez ${tag}`,
    questionCount: 2,
    sections: [{ title: "Test", from: 1, to: 2, type: "choice", options: 4, points: 1 }],
  });
  const id = res.json().id as string;
  quickIds.push(id);
  const key = [
    { t: "choice", v: ["a"] },
    { t: "choice", v: ["b"] },
  ];
  await f.call("PUT", `/admin/quick-tests/${id}/key`, f.teacher, { key });
  await upload(`/admin/quick-tests/${id}/pages`, f.teacher);
  await upload(`/admin/quick-tests/${id}/pages`, f.teacher);
  await f.call("POST", `/admin/quick-tests/${id}/publish`, f.teacher);
  const s = await f.student();
  const a = (await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json() as { id: string };
  await f.call("PUT", `/quick-attempts/${a.id}/answers/1`, s.headers, { value: "a" });
  const photo = (await upload(`/quick-attempts/${a.id}/draft-photos`, s.headers)).json() as { id: string };
  return { id, s, attemptId: a.id, photoId: photo.id };
}

const quickState = (testId: string) =>
  f.prisma.quickAttempt.findMany({
    where: { testId },
    select: { userId: true, score: true, answers: true, draftPhotos: { select: { id: true } } },
  });

describe("tez test o'chirilsa natijalari bilan axlat qutisiga (T-412)", () => {
  it("test, sahifa va qoralama rasmi o'chadi va tiklanadi; natijalar joyida", async () => {
    const q = await quick();
    await remove(`/quick-attempts/${q.attemptId}/draft-photos/${q.photoId}`, q.s.headers);
    await back("DraftPhoto", q.photoId);
    await f.call("POST", `/quick-attempts/${q.attemptId}/submit`, q.s.headers);
    const before = await quickState(q.id);
    expect(before[0]).toMatchObject({ score: 1, draftPhotos: [{ id: q.photoId }] });

    const pages = async () => (await f.prisma.quickTest.findUniqueOrThrow({ where: { id: q.id } })).pages;
    const two = await pages();
    await remove(`/admin/quick-tests/${q.id}/pages/1`);
    await back("QuickPage");
    expect(await pages()).toEqual(two);
    expect((await f.call("GET", `/quick-tests/${q.id}/pages/1`, q.s.headers)).statusCode).toBe(200);

    await remove(`/admin/quick-tests/${q.id}`);
    expect(await f.prisma.quickAttempt.count({ where: { testId: q.id } })).toBe(0);
    const rows = (await f.call("GET", "/admin/trash", f.teacher)).json() as TrashRow[];
    expect(rows.find((r) => r.title === `Tez ${tag}`)).toMatchObject({ entity: "QuickTest" });
    const trashed = await item("QuickTest", q.id);
    expect((await restore(trashed.id, q.s.headers)).statusCode).toBe(403);
    await back("QuickTest", q.id);
    expect(await quickState(q.id)).toEqual(before);
    expect((await f.call("GET", `/quick-draft-photos/${q.photoId}`, q.s.headers)).statusCode).toBe(200);
    // Ikkinchi marta tiklanmaydi, nusxa esa arxivda qoladi
    expect((await restore(trashed.id)).statusCode).toBe(404);
    expect(await f.prisma.trashItem.count({ where: { id: trashed.id } })).toBe(1);
  });

  it("test, keyin o'quvchi o'chirilsa: avval o'quvchi tiklanadi, natija yo'qolmaydi", async () => {
    const q = await quick();
    await f.call("POST", `/quick-attempts/${q.attemptId}/submit`, q.s.headers);
    const before = await quickState(q.id);
    await remove(`/admin/quick-tests/${q.id}`);
    await remove(`/admin/students/${q.s.id}`);
    const res = await restore((await item("QuickTest", q.id)).id);
    expect(res.statusCode).toBe(409);
    expect(res.json().message).toContain("Avval oʻquvchini tiklang");
    await back("Student", q.s.id);
    await back("QuickTest", q.id);
    expect(await quickState(q.id)).toEqual(before);
  });

  it("o'quvchi, keyin test o'chirilsa: avval test tiklanadi; o'quvchi qoralamasi bilan qaytadi", async () => {
    const q = await quick();
    await f.call("POST", `/quick-attempts/${q.attemptId}/submit`, q.s.headers);
    const before = await quickState(q.id);
    await remove(`/admin/students/${q.s.id}`);
    await back("Student", q.s.id);
    expect(await quickState(q.id)).toEqual(before);
    await remove(`/admin/students/${q.s.id}`);
    await remove(`/admin/quick-tests/${q.id}`);
    expect((await restore((await item("Student", q.s.id)).id)).statusCode).toBe(409);
    await back("QuickTest", q.id);
    await back("Student", q.s.id);
    expect(await quickState(q.id)).toEqual(before);
  });
});

describe("haftalik, mock, yechim rasmi (T-412)", () => {
  it("ishlanmagan haftalik va mock test savollari bilan tiklanadi", async () => {
    const qids = await f.questions();
    const w = await f.weekly(qids);
    await remove(`/admin/weekly/${w}`);
    await back("WeeklyTest", w);
    expect(await f.prisma.weeklyQuestion.count({ where: { weeklyTestId: w } })).toBe(2);

    const mock = await f.prisma.mockTest.create({
      data: {
        title: `Mock ${tag}`,
        template: { durationMin: 30 },
        opensAt: new Date(),
        closesAt: new Date(Date.now() + 3_600_000),
        questions: { create: qids.map((questionId, order) => ({ questionId, order, section: 0 })) },
      },
    });
    await remove(`/admin/mocks/${mock.id}`);
    await back("MockTest", mock.id);
    expect(await f.prisma.mockQuestion.count({ where: { mockTestId: mock.id } })).toBe(2);
  });

  it("o'quvchi olib tashlagan yechim rasmi tiklanadi", async () => {
    const qids = await f.questions();
    const w = await f.weekly(qids);
    const s = await f.student();
    const a = (await f.call("POST", `/weekly/${w}/attempts`, s.headers)).json() as { id: string };
    await f.photo(s.headers, { attemptId: a.id, qid: qids[0] ?? "" });
    const p = await f.prisma.solutionPhoto.findFirstOrThrow({ where: { attemptId: a.id } });
    await remove(`/weekly-attempts/${a.id}/photos/${p.id}`, s.headers);
    await back("SolutionPhoto", p.id);
    expect(await f.prisma.solutionPhoto.count({ where: { id: p.id } })).toBe(1);
  });
});

describe("to'lov, oylik, davomat, e'lon (T-412)", () => {
  it("o'quvchi bekor qilgan chek tiklanadi", async () => {
    const s = await f.student();
    const p = await f.prisma.payment.create({ data: { userId: s.id, planId, amountUzs: 200_000 } });
    await remove(`/billing/payments/${p.id}`, s.headers);
    await back("Payment", p.id);
    expect((await f.prisma.payment.findUniqueOrThrow({ where: { id: p.id } })).status).toBe("PENDING");
  });

  it("BR-B08: bekor qilingan to'lov tiklansa obuna davrlari avvalgidek bo'ladi", async () => {
    const s = await f.student();
    const pay = async () =>
      (await f.call("POST", `/admin/students/${s.id}/cash-payments`, f.teacher, { planId })).statusCode;
    expect(await pay()).toBe(201);
    expect(await pay()).toBe(201);
    const state = () =>
      f.prisma.subscription.findMany({ where: { userId: s.id }, orderBy: { startsAt: "asc" } });
    const before = await state();
    const first = before[0]?.paymentId ?? "";
    await f.call("POST", `/admin/payments/${first}/revoke`, f.teacher, { reason: "Xato" });
    expect(await state()).toHaveLength(1);
    await back("Subscription", before[0]?.id);
    const after = await state();
    expect(after.map((x) => x.id)).toEqual(before.map((x) => x.id));
    // Surilgan davr aynan joyiga qaytadi (bir necha ms farq: bekor qilish vaqti)
    after.forEach((x, i) =>
      expect(Math.abs(x.endsAt.getTime() - (before[i]?.endsAt.getTime() ?? 0))).toBeLessThan(5000),
    );
    expect((await f.prisma.payment.findUniqueOrThrow({ where: { id: first } })).status).toBe("APPROVED");
  });

  it("bekor qilingan oylik tiklanadi; yordamchi ko'rmaydi ham, tiklamaydi ham", async () => {
    const a = await f.student(false);
    await f.prisma.user.update({ where: { id: a.id }, data: FULL_ASSISTANT });
    const body = { staffId: a.id, month: "2025-01", amountUzs: 900_000 };
    const p = (await f.call("POST", "/admin/salaries", f.teacher, body)).json() as { id: string };
    await remove(`/admin/salaries/${p.id}`);
    const t = await item("Salary", p.id);
    const seen = (await f.call("GET", "/admin/trash", a.headers)).json() as TrashRow[];
    expect(seen.some((r) => r.id === t.id)).toBe(false);
    expect((await restore(t.id, a.headers)).statusCode).toBe(403);
    await back("Salary", p.id);
    expect(await f.prisma.staffSalary.count({ where: { id: p.id } })).toBe(1);
    await f.prisma.staffSalary.delete({ where: { id: p.id } });
  });

  it("olib tashlangan davomat belgilari (bittalab va to'plam) tiklanadi", async () => {
    const g = await group("Davomat");
    const [a, b] = [await f.student(), await f.student()];
    await f.call("POST", `/admin/groups/${g}/students`, f.teacher, { userIds: [a.id, b.id] });
    await f.prisma.studentProfile.updateMany({
      where: { userId: { in: [a.id, b.id] } },
      data: { groupJoinedAt: new Date("2026-01-01") },
    });
    const date = "2026-12-02";
    await f.call("PUT", `/admin/groups/${g}/attendance`, f.teacher, {
      date,
      marks: [
        { userId: a.id, status: "PRESENT" },
        { userId: b.id, status: "ABSENT" },
      ],
    });
    const count = () => f.prisma.attendance.count({ where: { groupId: g } });
    await remove(`/admin/groups/${g}/attendance/${a.id}?date=${date}`);
    expect(await count()).toBe(1);
    await back("Attendance");
    expect(await count()).toBe(2);
    const changes = [a, b].map((s) => ({ date, userId: s.id, status: null }));
    const res = await f.call("PUT", `/admin/groups/${g}/attendance/batch`, f.teacher, { changes });
    expect(res.statusCode).toBeLessThan(300);
    expect(await count()).toBe(0);
    await back("Attendance");
    expect(await count()).toBe(2);
  });

  it("bekor qilingan rejalashtirilgan e'lon tiklanadi", async () => {
    const sendAt = new Date(Date.now() + 3_600_000).toISOString();
    const made = await f.call("POST", "/admin/broadcast/scheduled", f.teacher, {
      text: `Eʼlon ${tag}`,
      audience: "students",
      groupId: await group("Eʼlon"),
      appButton: false,
      sendAt,
    });
    expect(made.json()).toMatchObject({ id: expect.any(String) });
    const plan = made.json() as { id: string };
    await remove(`/admin/broadcast/scheduled/${plan.id}`);
    await back("BroadcastPlan", plan.id);
    expect(await f.prisma.broadcastPlan.count({ where: { id: plan.id } })).toBe(1);
    await f.prisma.broadcastPlan.delete({ where: { id: plan.id } });
  });
});

describe("birlashtirishda o'chadigan qo'lda yozuv (T-412)", () => {
  it("axlat qutisiga tushadi va alohida o'quvchi bo'lib tiklanadi", async () => {
    const g = await group("Birlashma");
    const s = await f.student();
    const manual = await f.prisma.user.create({
      data: {
        firstName: "Qoʻlda",
        student: { create: { fullName: `Qoʻlda ${tag}`, groupId: g, acceptedAt: new Date() } },
      },
    });
    const date = new Date("2026-12-03");
    await f.prisma.attendance.createMany({
      data: [
        { userId: manual.id, groupId: g, date, status: "PRESENT" },
        { userId: s.id, groupId: g, date, status: "LATE" },
      ],
    });
    await f.call("POST", `/admin/students/${s.id}/merge`, f.teacher, { manualId: manual.id });
    expect(await f.prisma.user.count({ where: { id: manual.id } })).toBe(0);
    await back("Student", manual.id);
    const marks = await f.prisma.attendance.findMany({ where: { userId: manual.id } });
    expect(marks.map((m) => m.status)).toEqual(["PRESENT"]);
    await f.prisma.user.delete({ where: { id: manual.id } });
  });
});
