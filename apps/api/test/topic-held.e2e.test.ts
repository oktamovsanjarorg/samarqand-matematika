import type { AttemptResult, AttemptView } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.cleanup();
});

/** Ikki savolli e'lon qilingan mavzu */
async function topic() {
  const qids = await f.questions();
  const { topicId } = await f.prisma.question.findUniqueOrThrow({ where: { id: qids[0] } });
  await f.prisma.question.updateMany({ where: { id: { in: qids } }, data: { isPublished: true } });
  await f.prisma.course.updateMany({
    where: { topics: { some: { id: topicId } } },
    data: { isPublished: true },
  });
  return { topicId, qids };
}
const idsOf = (v: AttemptView) => v.questions.map((x) => x.question.id);

describe("yopilmagan haftalik test savollari mavzu testida ochilmaydi (T-395, BR-W08)", () => {
  it("BR-W08: yangi urinishga haftalikdagi savol kirmaydi", async () => {
    const { topicId, qids } = await topic();
    await f.weekly([qids[0] ?? ""]);
    const s = await f.student();
    const a = (await f.call("POST", `/topics/${topicId}/attempts`, s.headers)).json() as AttemptView;
    expect(idsOf(a)).toEqual([qids[1]]);
  });

  it("BR-W08: oldin boshlangan urinishdan ham olinadi, natijada javobi ko'rinmaydi", async () => {
    const { topicId, qids } = await topic();
    const s = await f.student();
    const a = (await f.call("POST", `/topics/${topicId}/attempts`, s.headers)).json() as AttemptView;
    expect(idsOf(a)).toEqual(qids);
    await f.weekly([qids[0] ?? ""]);
    const r = (await f.call("POST", `/attempts/${a.id}/submit`, s.headers)).json() as AttemptResult;
    expect(r.items.map((x) => x.question.id)).toEqual([qids[1]]);
  });

  it("BR-W08: hamma savol haftalikda bo'lsa sababi aytiladi", async () => {
    const { topicId, qids } = await topic();
    await f.weekly(qids);
    const s = await f.student();
    const res = await f.call("POST", `/topics/${topicId}/attempts`, s.headers);
    expect(res.statusCode).toBe(404);
    expect(res.json().message).toContain("yopilgach ochiladi");
  });
});
