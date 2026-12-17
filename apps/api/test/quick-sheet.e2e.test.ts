import type { AdminQuickResults, AdminQuickSheet, QuickAttemptView } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const tests: string[] = [];
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]);

beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.quickTest.deleteMany({ where: { id: { in: tests } } });
  await f.cleanup();
});

/** 3 ta variantli savol, kalit: a, b, c; natija va javoblar o'quvchiga ko'rsatilmaydi */
async function published() {
  const res = await f.call("POST", "/admin/quick-tests", f.teacher, {
    title: "Varaqa sinovi",
    questionCount: 3,
    sections: [{ from: 1, to: 3, type: "choice", options: 4, points: 1 }],
    showResult: "NEVER",
    showAnswers: "NEVER",
  });
  const id = res.json().id as string;
  tests.push(id);
  const key = ["a", "b", "c"].map((v) => ({ t: "choice", v: [v] }));
  await f.call("PUT", `/admin/quick-tests/${id}/key`, f.teacher, { key });
  await f.app.inject({
    method: "POST",
    url: `/api/admin/quick-tests/${id}/pages`,
    headers: { ...f.teacher, "content-type": "image/jpeg" },
    payload: JPEG,
  });
  expect((await f.call("POST", `/admin/quick-tests/${id}/publish`, f.teacher)).statusCode).toBe(200);
  return id;
}

async function attempt(id: string, answers: Record<number, string>) {
  const s = await f.student();
  const a = (await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json() as QuickAttemptView;
  for (const [q, value] of Object.entries(answers))
    await f.call("PUT", `/quick-attempts/${a.id}/answers/${q}`, s.headers, { value });
  await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
  return { s, attemptId: a.id };
}

describe("T-340: natijalar, javob varaqasi va savol statistikasi", () => {
  it("ustoz o'quvchining javob varaqasini ko'radi, siyosat yopiq bo'lsa ham", async () => {
    const id = await published();
    const { attemptId } = await attempt(id, { 1: "a", 2: "d" });
    const res = await f.call("GET", `/admin/quick-tests/${id}/attempts/${attemptId}`, f.teacher);
    expect(res.statusCode).toBe(200);
    const sheet = res.json() as AdminQuickSheet;
    expect(sheet).toMatchObject({ attemptId, score: 1, maxScore: 3 });
    expect(sheet.rows).toEqual([
      { q: 1, state: "correct", yours: "a", expected: { t: "choice", v: ["a"] } },
      { q: 2, state: "wrong", yours: "d", expected: { t: "choice", v: ["b"] } },
      { q: 3, state: "blank", yours: null, expected: { t: "choice", v: ["c"] } },
    ]);
  });

  it("ruxsat yo'q: o'quvchi varaqani ololmaydi; boshqa testning urinishi topilmaydi", async () => {
    const id = await published();
    const other = await published();
    const { s, attemptId } = await attempt(id, { 1: "a" });
    const url = `/admin/quick-tests/${id}/attempts/${attemptId}`;
    expect((await f.call("GET", url, s.headers)).statusCode).toBe(403);
    expect((await f.call("GET", url, {})).statusCode).toBe(401);
    const wrongTest = `/admin/quick-tests/${other}/attempts/${attemptId}`;
    expect((await f.call("GET", wrongTest, f.teacher)).statusCode).toBe(404);
  });

  it("statistika: savol bo'yicha to'g'ri foizi va eng ko'p tanlangan xato variant", async () => {
    const id = await published();
    await attempt(id, { 1: "a", 2: "d", 3: "c" });
    await attempt(id, { 1: "a", 2: "d" });
    await attempt(id, { 1: "b", 2: "c" });
    const r = (
      await f.call("GET", `/admin/quick-tests/${id}/results`, f.teacher)
    ).json() as AdminQuickResults;
    expect(r.rows.map((x) => x.rank)).toEqual([1, 2, 3]);
    expect(r.items.map((x) => x.correctPct)).toEqual([67, 0, 33]);
    expect(r.items[1]).toMatchObject({ answered: 3, topWrong: { value: "d", count: 2 } });
    expect(r.items[2]).toMatchObject({ answered: 1, topWrong: null });
  });
});
