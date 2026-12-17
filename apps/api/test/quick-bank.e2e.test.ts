import type { AdminQuickTestDetail, QuickAttemptView, QuickResultView } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let topicId = "";
const tests: string[] = [];

beforeAll(async () => {
  f = await weeklyFixture();
  // "Aralash" mavzusi: 1+1? (SINGLE, to'g'ri "2" = B) va 1/2+1/4? (NUMERIC 3/4)
  const [qid] = await f.questions();
  topicId = (await f.prisma.question.findUniqueOrThrow({ where: { id: qid ?? "" } })).topicId;
  await f.call("POST", `/admin/topics/${topicId}/questions`, f.teacher, {
    type: "WRITTEN",
    text: "Isbotlang",
  });
});
afterAll(async () => {
  await f.prisma.quickTest.deleteMany({ where: { id: { in: tests } } });
  await f.cleanup();
});

const fromBank = async (body: object) => {
  const res = await f.call("POST", "/admin/quick-tests/from-bank", f.teacher, {
    title: "Bankdan",
    topicIds: [topicId],
    ...body,
  });
  if (res.statusCode === 201) tests.push(res.json().id as string);
  return res;
};

describe("T-343 savollar bankidan tez test", () => {
  it("ruxsat yo'q: o'quvchi bankdan test yig'a olmaydi", async () => {
    const s = await f.student();
    const res = await f.call("POST", "/admin/quick-tests/from-bank", s.headers, {
      title: "X",
      topicIds: [topicId],
      count: 1,
    });
    expect(res.statusCode).toBe(403);
  });

  it("yetarli mos savol bo'lmasa aytiladi; yozma savol olinmaydi", async () => {
    const res = await fromBank({ count: 3 });
    expect(res.statusCode).toBe(409);
    expect(res.json().message).toBe("Bankda faqat 2 ta mos savol bor: sonini kamaytiring");
    expect((await fromBank({ count: 1, difficulty: 3 })).statusCode).toBe(409);
  });

  it("BR-QT01: kalit bankdan, fayl kerak emas, o'quvchiga savol matni javobsiz ketadi", async () => {
    const res = await fromBank({ count: 2, difficulty: 2 });
    expect(res.statusCode).toBe(201);
    const id = res.json().id as string;
    const t = (await f.call("GET", `/admin/quick-tests/${id}`, f.teacher)).json() as AdminQuickTestDetail;
    expect(t.questionCount).toBe(2);
    expect(t.key).toEqual([
      { t: "choice", v: ["b"] },
      { t: "numeric", v: "3/4" },
    ]);
    expect(t.sections.map((s) => [s.type, s.options])).toEqual([
      ["choice", 2],
      ["numeric", 4],
    ]);
    expect(t.bank.map((q) => q.text)).toEqual(["1+1?", "1/2+1/4?"]);

    // Savollar soni bankka bog'langan: o'zgartirib bo'lmaydi
    const changed = await f.call("PUT", `/admin/quick-tests/${id}`, f.teacher, {
      title: t.title,
      questionCount: 3,
      sections: [{ from: 1, to: 3, type: "choice" }],
    });
    expect(changed.statusCode).toBe(400);

    expect((await f.call("POST", `/admin/quick-tests/${id}/publish`, f.teacher)).statusCode).toBe(200);
    const s = await f.student();
    const a = (await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json() as QuickAttemptView;
    expect(a.pageCount).toBe(0);
    expect(a.bank).toEqual([
      { id: expect.any(String), text: "1+1?", options: ["1", "2"] },
      { id: expect.any(String), text: "1/2+1/4?", options: [] },
    ]);
    expect(JSON.stringify(a)).not.toMatch(/3\/4|optionId|"t":"choice"/);

    const put = (q: number, value: string) =>
      f.call("PUT", `/quick-attempts/${a.id}/answers/${q}`, s.headers, { value });
    expect((await put(1, "b")).statusCode).toBe(204);
    expect((await put(2, "0,75")).statusCode).toBe(204);
    expect((await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers)).statusCode).toBe(200);
    const r = (await f.call("GET", `/quick-attempts/${a.id}/result`, s.headers)).json() as QuickResultView;
    expect(r.grade).toMatchObject({ correct: 2, wrong: 0, score: 2, maxScore: 2 });
  });
});
