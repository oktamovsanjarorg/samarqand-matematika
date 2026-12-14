import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const tests: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.quickTest.deleteMany({ where: { id: { in: tests } } });
  await f.cleanup();
});

/** Tez test natijasi va haftalik javobdagi AI tekshiruvi bor o'quvchi */
async function studentWithResults() {
  const s = await f.student();
  const quick = await f.prisma.quickTest.create({
    data: { title: "Tiklash sinovi", questionCount: 1, sections: [] },
  });
  tests.push(quick.id);
  await f.prisma.quickAttempt.create({
    data: {
      testId: quick.id,
      userId: s.id,
      answers: { "1": "a" },
      states: ["correct"],
      score: 1,
      maxScore: 1,
      submittedAt: new Date(),
    },
  });
  const q = await f.questions();
  const w = await f.weekly(q);
  const a = (await f.call("POST", `/weekly/${w}/attempts`, s.headers)).json();
  await f.call("POST", `/weekly-attempts/${a.id}/submit`, s.headers);
  await f.prisma.aiReview.create({
    data: { attemptId: a.id, questionId: q[0] ?? "", suspected: true, verdict: { verdict: "ok" } },
  });
  return { s, attemptId: a.id as string };
}

describe("tiklashda natijalar yo'qolmaydi (T-393, BR-S08)", () => {
  it("BR-S08: tez test natijasi va AI shubha belgisi o'quvchi bilan qaytadi", async () => {
    const { s, attemptId } = await studentWithResults();
    expect((await f.call("DELETE", `/admin/students/${s.id}`, f.teacher)).statusCode).toBe(204);
    const item = await f.prisma.trashItem.findFirstOrThrow({ where: { entity: "Student", entityId: s.id } });
    expect((await f.call("POST", `/admin/trash/${item.id}/restore`, f.teacher)).statusCode).toBe(200);

    const quick = await f.prisma.quickAttempt.findFirst({ where: { userId: s.id } });
    expect(quick).toMatchObject({ score: 1, answers: { "1": "a" }, states: ["correct"] });
    const review = await f.prisma.aiReview.findFirst({ where: { attemptId } });
    expect(review).toMatchObject({ suspected: true, verdict: { verdict: "ok" } });
  });
});
