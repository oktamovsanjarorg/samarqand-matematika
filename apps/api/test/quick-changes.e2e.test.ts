import type {
  AdminQuickResults,
  QuickAttemptView,
  QuickResultView,
  StudentQuickRow,
} from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { QuickScheduler } from "../src/quick/quick-scheduler";
import { weeklyFixture } from "./weekly-fixture";

type Fixture = Awaited<ReturnType<typeof weeklyFixture>>;
type Pupil = Awaited<ReturnType<Fixture["student"]>>;
const MINUTE = 60_000;
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]);
const section = { title: "Test", from: 1, to: 2, type: "choice", options: 4, points: 1 };
const BASE = { title: "Oʻzgarish sinovi", questionCount: 2, sections: [section] };
const choice = (...v: string[]) => v.map((x) => ({ t: "choice", v: [x] }));

let f: Fixture;
const tests: string[] = [];

beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.quickTest.deleteMany({ where: { id: { in: tests } } });
  await f.cleanup();
});

/** 2 ta savol, kalit a, b, nashr qilingan */
async function quickTest(extra: object = {}) {
  const id = (await f.call("POST", "/admin/quick-tests", f.teacher, { ...BASE, ...extra })).json()
    .id as string;
  tests.push(id);
  await f.call("PUT", `/admin/quick-tests/${id}/key`, f.teacher, { key: choice("a", "b") });
  await f.app.inject({
    method: "POST",
    url: `/api/admin/quick-tests/${id}/pages`,
    headers: { ...f.teacher, "content-type": "image/jpeg" },
    payload: JPEG,
  });
  expect((await f.call("POST", `/admin/quick-tests/${id}/publish`, f.teacher)).statusCode).toBe(200);
  return id;
}

const change = async (id: string, extra: object) =>
  expect((await f.call("PUT", `/admin/quick-tests/${id}`, f.teacher, { ...BASE, ...extra })).statusCode).toBe(
    200,
  );

const start = async (id: string, s: Pupil) =>
  (await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json<QuickAttemptView>();

/** Boshlaydi, javoblarni yozadi va topshiradi */
async function take(id: string, s: Pupil, ...answers: string[]) {
  const a = await start(id, s);
  for (const [i, value] of answers.entries())
    await f.call("PUT", `/quick-attempts/${a.id}/answers/${i + 1}`, s.headers, { value });
  await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
  return a.id;
}

const inList = async (id: string, s: Pupil) =>
  (await f.call("GET", "/quick-tests", s.headers)).json<StudentQuickRow[]>().find((x) => x.id === id)
    ?.attempt;
const result = async (attempt: string, s: Pupil) =>
  (await f.call("GET", `/quick-attempts/${attempt}/result`, s.headers)).json<QuickResultView>();

describe("Tez test: ustoz sozlamani o'zgartirsa (T-415)", () => {
  it("BR-QT01: natija yopiq bo'lsa ro'yxatda ham ball ko'rinmaydi", async () => {
    const s = await f.student();
    const never = await quickTest({ showResult: "NEVER" });
    const later = await quickTest({ showResult: "AFTER_CLOSE", closesAt: f.at(60 * MINUTE) });
    const now = await quickTest({ showResult: "NOW" });
    for (const id of [never, later, now]) await take(id, s, "a");
    const hidden = { submitted: true, score: null, maxScore: null };
    expect(await inList(never, s)).toMatchObject(hidden);
    expect(await inList(later, s)).toMatchObject(hidden);
    expect(await inList(now, s)).toMatchObject({ submitted: true, score: 1, maxScore: 2 });

    await change(later, { showResult: "AFTER_CLOSE", closesAt: f.at(-MINUTE) });
    expect(await inList(later, s)).toMatchObject({ score: 1, maxScore: 2 });
  });

  it("BR-QT02: davomiylik uzaytirilsa yoki olib tashlansa boshlangan urinish muddati ham o'zgaradi", async () => {
    const s = await f.student();
    const id = await quickTest({ durationMin: 10 });
    const a = await start(id, s);
    const deadline = async () =>
      (await f.call("GET", `/quick-attempts/${a.id}`, s.headers)).json<QuickAttemptView>().deadlineAt;
    await change(id, { durationMin: 60 });
    expect(Date.parse((await deadline()) ?? "") - Date.parse(a.deadlineAt ?? "")).toBe(50 * MINUTE);
    await change(id, { durationMin: null });
    expect(await deadline()).toBeNull();
  });

  it("BR-QT02: test hozir yopilsa boshlangan urinishga javob yozilmaydi va u o'zi topshiriladi", async () => {
    const [s, done] = [await f.student(), await f.student()];
    const id = await quickTest();
    const a = await start(id, s);
    await f.call("PUT", `/quick-attempts/${a.id}/answers/1`, s.headers, { value: "a" });
    const finished = await take(id, done, "b");
    const before = await f.prisma.quickAttempt.findUniqueOrThrow({ where: { id: finished } });

    await change(id, { closesAt: f.at(-MINUTE) });
    const late = await f.call("PUT", `/quick-attempts/${a.id}/answers/2`, s.headers, { value: "b" });
    expect(late.statusCode).toBe(409);
    await f.app.get(QuickScheduler).tick(new Date());
    const row = await f.prisma.quickAttempt.findUniqueOrThrow({ where: { id: a.id } });
    expect(row).toMatchObject({ score: 1, maxScore: 2 });
    expect(row.submittedAt).not.toBeNull();
    // Topshirilgan urinishga tegilmaydi
    const after = await f.prisma.quickAttempt.findUniqueOrThrow({ where: { id: finished } });
    expect(after).toEqual(before);
  });

  it("BR-QT03: savol qo'shilsa ball kalit to'liq yozilgandan keyin o'zgaradi, xabar bir marta to'g'ri ketadi", async () => {
    const s = await f.student();
    const id = await quickTest();
    const attempt = await take(id, s, "a");
    const messages = () => f.messagesTo(s.telegramId).filter((m) => JSON.stringify(m).includes("yangilandi"));

    await change(id, { questionCount: 4, sections: [{ ...section, to: 4 }] });
    await new Promise((r) => setTimeout(r, 300));
    expect(await f.prisma.quickAttempt.findUniqueOrThrow({ where: { id: attempt } })).toMatchObject({
      score: 1,
      maxScore: 2,
    });
    expect(messages()).toHaveLength(0);
    expect(await inList(id, s)).toMatchObject({ score: null });
    const hidden = await result(attempt, s);
    expect(hidden.grade).toBeNull();
    expect(hidden.resultHint).toBe("Ustoz testni tuzatyapti, natija birozdan keyin chiqadi");

    const key = choice("a", "b", "c", "d");
    expect((await f.call("PUT", `/admin/quick-tests/${id}/key`, f.teacher, { key })).statusCode).toBe(200);
    await expect.poll(() => messages().length).toBe(1);
    expect((await result(attempt, s)).grade).toMatchObject({ score: 1, maxScore: 4 });
  });

  it("teng ballda ustoz ko'radigan o'rin o'quvchinikidek teng", async () => {
    const id = await quickTest();
    for (const answers of [["a", "b"], ["a"], ["a"], []]) await take(id, await f.student(), ...answers);
    const res = (
      await f.call("GET", `/admin/quick-tests/${id}/results`, f.teacher)
    ).json<AdminQuickResults>();
    expect(res.rows.map((r) => r.rank)).toEqual([1, 2, 2, 4]);
  });

  it("BR-QT05: bir vaqtda ikki marta boshlansa ham bitta urinish, xatosiz", async () => {
    const s = await f.student();
    const id = await quickTest();
    const all = await Promise.all([1, 2, 3].map(() => f.call("POST", `/quick-tests/${id}/start`, s.headers)));
    expect(all.map((r) => r.statusCode)).toEqual([200, 200, 200]);
    expect(new Set(all.map((r) => r.json<QuickAttemptView>().id)).size).toBe(1);
  });
});
