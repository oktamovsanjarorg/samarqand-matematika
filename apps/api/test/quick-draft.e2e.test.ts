import type { AdminQuickSheet, DraftVerdict, QuickAttemptView } from "@samarqand/shared";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { QuickScheduler } from "../src/quick/quick-scheduler";
import { testAi } from "./helpers";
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
beforeEach(() => {
  testAi.draft = () => null;
  testAi.draftCalls.length = 0;
});

const verdict: DraftVerdict = {
  summary: "1-savolda yechim bor, 2-savolda yoʻq",
  questions: [
    { q: 1, verdict: "METHOD_OK", answerFollows: true, mistake: "", note: "Yoʻl toʻgʻri" },
    { q: 2, verdict: "NO_WORK", answerFollows: false, mistake: "", note: "Qoralamada yechim yoʻq" },
  ],
};

async function published(draftRequired = false) {
  const res = await f.call("POST", "/admin/quick-tests", f.teacher, {
    title: "Qoralama sinovi",
    questionCount: 3,
    sections: [{ from: 1, to: 3, type: "choice", options: 4, points: 1 }],
    draftRequired,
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

const upload = (headers: Record<string, string>, attemptId: string, payload: Buffer = JPEG) =>
  f.app.inject({
    method: "POST",
    url: `/api/quick-attempts/${attemptId}/draft-photos`,
    headers: { ...headers, "content-type": "image/jpeg" },
    payload,
  });

async function started(id: string) {
  const s = await f.student();
  const a = (await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json() as QuickAttemptView;
  return { s, a };
}

const answer = (h: Record<string, string>, aid: string, q: number, value: string) =>
  f.call("PUT", `/quick-attempts/${aid}/answers/${q}`, h, { value });
const tick = () => f.app.get(QuickScheduler).tick(new Date());

describe("T-404: tez test qoralamasi", () => {
  it("qoralama rasmi yuklanadi, ro'yxatda ko'rinadi, o'chiriladi; rasm bo'lmasa rad etiladi", async () => {
    const { s, a } = await started(await published());
    expect(a).toMatchObject({ draftPhotos: [], draftRequired: false });
    expect((await upload(s.headers, a.id, Buffer.from("matn"))).statusCode).toBe(400);
    const r = await upload(s.headers, a.id);
    expect(r.statusCode).toBe(201);
    const id = r.json().id as string;
    const again = (await f.call("GET", `/quick-attempts/${a.id}`, s.headers)).json() as QuickAttemptView;
    expect(again.draftPhotos).toEqual([id]);
    expect((await f.call("GET", `/quick-draft-photos/${id}`, s.headers)).statusCode).toBe(200);
    expect((await f.call("DELETE", `/quick-attempts/${a.id}/draft-photos/${id}`, s.headers)).statusCode).toBe(
      204,
    );
    expect(await f.prisma.quickDraftPhoto.count({ where: { attemptId: a.id } })).toBe(0);
  });

  it("rasm soni 10 tadan oshmaydi; topshirilgach yangi rasm qabul qilinmaydi", async () => {
    const { s, a } = await started(await published());
    const ok = await Promise.all(Array.from({ length: 12 }, () => upload(s.headers, a.id)));
    expect(ok.filter((x) => x.statusCode === 201)).toHaveLength(10);
    expect(ok.filter((x) => x.statusCode === 409)).toHaveLength(2);
    await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
    expect((await upload(s.headers, a.id)).statusCode).toBe(409);
  });

  it("majburiy testda rasmsiz topshirib bo'lmaydi, rasm bilan bo'ladi", async () => {
    const { s, a } = await started(await published(true));
    expect(a.draftRequired).toBe(true);
    const no = await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
    expect(no.statusCode).toBe(409);
    expect(no.body).toContain("Qoralamangiz");
    await upload(s.headers, a.id);
    expect((await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers)).statusCode).toBe(200);
  });

  it("maxfiylik: begona o'quvchiga rasm ko'rinmaydi, ota-ona va xodimga ko'rinadi", async () => {
    const { s, a } = await started(await published());
    const id = (await upload(s.headers, a.id)).json().id as string;
    const other = await f.student();
    expect((await f.call("GET", `/quick-draft-photos/${id}`, other.headers)).statusCode).toBe(404);
    expect((await f.call("GET", `/quick-draft-photos/${id}`, f.teacher)).statusCode).toBe(200);
    expect(
      (await f.call("DELETE", `/quick-attempts/${a.id}/draft-photos/${id}`, other.headers)).statusCode,
    ).toBe(404);

    const parent = await f.student(false);
    await f.prisma.user.update({ where: { id: parent.id }, data: { role: "PARENT" } });
    const profile = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: s.id } });
    const link = { parentId: parent.id, studentId: profile.id, phone: "998900000009" };
    await f.prisma.parentLink.create({ data: { ...link, status: "PENDING" } });
    expect((await f.call("GET", `/quick-draft-photos/${id}`, parent.headers)).statusCode).toBe(404);
    await f.prisma.parentLink.updateMany({ where: { parentId: parent.id }, data: { status: "APPROVED" } });
    expect((await f.call("GET", `/quick-draft-photos/${id}`, parent.headers)).statusCode).toBe(200);
  });

  it("AI: topshirilgach navbatga tushadi, savollar+rasm AI'ga boradi, natija ustoz varaqasida", async () => {
    const id = await published();
    const { s, a } = await started(id);
    await answer(s.headers, a.id, 1, "a");
    await answer(s.headers, a.id, 2, "b");
    await upload(s.headers, a.id);
    testAi.draft = () => verdict;
    await tick();
    expect(testAi.draftCalls).toHaveLength(0); // topshirilmaguncha tekshirilmaydi
    await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
    await tick();
    const call = testAi.draftCalls.at(-1);
    expect(call?.questions.map((q) => [q.q, q.studentAnswer, q.correctAnswer])).toEqual([
      [1, "a", "A"],
      [2, "b", "B"],
    ]);
    expect(call?.photos).toHaveLength(1);
    expect(call?.pages).toHaveLength(1);
    const sheet = (
      await f.call("GET", `/admin/quick-tests/${id}/attempts/${a.id}`, f.teacher)
    ).json() as AdminQuickSheet;
    expect(sheet.draft.photos).toHaveLength(1);
    expect(sheet.draft.review).toMatchObject({ status: "DONE", flagged: 1, disagreed: false });
    expect(sheet.draft.review?.verdict?.questions[1]?.verdict).toBe("NO_WORK");
  });

  it("BR-W05: o'quvchi natijasida AI izi yo'q", async () => {
    const id = await published();
    const { s, a } = await started(id);
    await answer(s.headers, a.id, 1, "a");
    await upload(s.headers, a.id);
    testAi.draft = () => verdict;
    await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
    await tick();
    const body = (await f.call("GET", `/quick-attempts/${a.id}/result`, s.headers)).body;
    for (const w of ["NO_WORK", "flagged", "verdict", "Qoralamada yechim"]) expect(body).not.toContain(w);
  });

  it("AI javob bermasa 3 martagacha qayta urinadi; rasmsiz urinish navbatga tushmaydi", async () => {
    const id = await published();
    const { s, a } = await started(id);
    await answer(s.headers, a.id, 1, "a");
    await upload(s.headers, a.id);
    await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
    const plain = await started(id);
    await f.call("POST", `/quick-attempts/${plain.a.id}/submit`, plain.s.headers);
    for (let i = 0; i < 4; i++) await tick();
    expect(await f.prisma.quickDraftReview.findUnique({ where: { attemptId: a.id } })).toMatchObject({
      status: "FAILED",
      tries: 3,
    });
    expect(await f.prisma.quickDraftReview.findUnique({ where: { attemptId: plain.a.id } })).toBeNull();
  });

  it("ustoz «rozi emasman» belgilaydi; boshqa rol belgilay olmaydi; AI tayyor bo'lmaguncha yo'q", async () => {
    const id = await published();
    const { s, a } = await started(id);
    await answer(s.headers, a.id, 1, "a");
    await upload(s.headers, a.id);
    await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
    const url = `/admin/quick-tests/${id}/attempts/${a.id}/draft-review`;
    expect((await f.call("PUT", url, s.headers, { disagreed: true })).statusCode).toBe(403);
    expect((await f.call("PUT", url, f.teacher, { disagreed: true })).statusCode).toBe(404);
    testAi.draft = () => verdict;
    await tick();
    expect((await f.call("PUT", url, f.teacher, { disagreed: true })).statusCode).toBe(204);
    const get = async () =>
      (
        (
          await f.call("GET", `/admin/quick-tests/${id}/attempts/${a.id}`, f.teacher)
        ).json() as AdminQuickSheet
      ).draft.review?.disagreed;
    expect(await get()).toBe(true);
    await f.call("PUT", url, f.teacher, { disagreed: false });
    expect(await get()).toBe(false);
  });
});
