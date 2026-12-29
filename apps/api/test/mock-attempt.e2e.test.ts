import type {
  AdminMockResults,
  AdminStudentCard,
  ChildSummary,
  MockOpen,
  MockResult,
  StudentMockRow,
} from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MockScheduler } from "../src/mock/mock-scheduler";
import { testAi } from "./helpers";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
let templateId: string;
const MIN = 60_000;

beforeAll(async () => {
  f = await weeklyFixture();
  const template = {
    name: "Urinish shabloni",
    durationMin: 30,
    scaleMax: 75,
    sections: [
      { title: "Yopiq", types: ["SINGLE"], count: 1, points: 1.5 },
      { title: "Ochiq", types: ["NUMERIC"], count: 1, points: 3 },
    ],
    grades: [{ label: "C", min: 20 }],
  };
  templateId = (await f.call("POST", "/admin/exam-templates", f.teacher, template)).json().id;
});
afterAll(async () => {
  await f.prisma.mockTest.deleteMany({ where: { templateId } });
  await f.prisma.examTemplate.deleteMany({ where: { id: templateId } });
  await f.cleanup();
});

/** Yangi mock: 1-bo'lim SINGLE (to'g'ri "b"), 2-bo'lim NUMERIC (3/4) */
async function mock(closesIn = 48 * f.HOUR, opensIn = -f.HOUR) {
  const [single = "", numeric = ""] = await f.questions();
  const res = await f.call("POST", "/admin/mocks", f.teacher, {
    title: "Sinov mock",
    templateId,
    opensAt: f.at(opensIn),
    closesAt: f.at(closesIn),
    sections: [[single], [numeric]],
    isPublished: true,
  });
  expect(res.statusCode).toBe(201);
  return { id: res.json().id as string, single, numeric };
}
const begin = async (headers: Record<string, string>, id: string) =>
  f.call("POST", `/mocks/${id}/attempts`, headers);

describe("Mock urinishi (T-051b)", () => {
  it("muddat server bo'yicha; to'g'ri javob yuborilmaydi; topshirilgach kutish, keyin javob qabul qilinmaydi", async () => {
    const m = await mock();
    const s = await f.student();
    const before = Date.now();
    const a = (await begin(s.headers, m.id)).json() as MockOpen;
    expect(a.status).toBe("OPEN");
    expect(new Date(a.deadline).getTime() - before).toBeGreaterThanOrEqual(30 * MIN - 2000);
    expect(new Date(a.deadline).getTime() - before).toBeLessThanOrEqual(30 * MIN + 2000);
    expect(a.sections).toEqual([
      { title: "Yopiq", count: 1, points: 1.5 },
      { title: "Ochiq", count: 1, points: 3 },
    ]);
    expect(JSON.stringify(a)).not.toMatch(/"answer"|"solution"|3\/4/);
    expect((await begin(s.headers, m.id)).json().id).toBe(a.id);

    const put = (qid: string, response: object) =>
      f.call("PUT", `/mock-attempts/${a.id}/answers/${qid}`, s.headers, { response });
    expect((await put(m.single, { optionId: "b" })).statusCode).toBe(204);
    expect((await put(m.numeric, { optionId: "b" })).statusCode).toBe(400);
    const other = await f.student();
    expect((await f.call("GET", `/mock-attempts/${a.id}`, other.headers)).statusCode).toBe(404);

    expect((await f.call("POST", `/mock-attempts/${a.id}/submit`, s.headers)).json().status).toBe("WAITING");
    expect((await put(m.single, { optionId: "a" })).statusCode).toBe(409);
    // Boshlangan mockning savollari o'zgarmaydi
    const [q2 = ""] = await f.questions();
    const edit = await f.call("PUT", `/admin/mocks/${m.id}`, f.teacher, {
      title: "Sinov mock",
      templateId,
      opensAt: f.at(-f.HOUR),
      closesAt: f.at(48 * f.HOUR),
      sections: [[q2], [m.numeric]],
    });
    expect(edit.statusCode).toBe(409);
  });

  it("BR-M05: vaqt tugasa saqlangan javoblar bilan topshiriladi; natija yopilgach bo'limlar bo'yicha, dastlabki", async () => {
    const m = await mock(10 * MIN);
    const s = await f.student();
    const a = (await begin(s.headers, m.id)).json() as MockOpen;
    // Oyna 10 daqiqada yopiladi: muddat oyna yopilishidan oshmaydi
    expect(new Date(a.deadline).getTime()).toBeLessThanOrEqual(Date.now() + 10 * MIN + 1000);
    await f.call("PUT", `/mock-attempts/${a.id}/answers/${m.single}`, s.headers, {
      response: { optionId: "b" },
    });
    await f.call("PUT", `/mock-attempts/${a.id}/answers/${m.numeric}`, s.headers, {
      response: { value: "0,7" },
    });
    const deadline = new Date(Date.now() - MIN);
    await f.prisma.mockAttempt.update({ where: { id: a.id }, data: { deadline } });
    const waiting = (await f.call("GET", `/mock-attempts/${a.id}`, s.headers)).json();
    expect(waiting).toMatchObject({ status: "WAITING", submittedAt: deadline.toISOString() });

    await f.prisma.mockTest.update({ where: { id: m.id }, data: { closesAt: new Date(Date.now() - 1000) } });
    const r = (await f.call("GET", `/mock-attempts/${a.id}`, s.headers)).json() as MockResult;
    expect(r).toMatchObject({
      status: "RESULT",
      raw: 1.5,
      maxRaw: 4.5,
      // Teng og'irlikli shkala: 2 savoldan 1 tasi = 50 (xom ball ulushi emas)
      scaled: 50,
      scaleMax: 75,
      grade: "C",
      approx: true,
    });
    expect(r.sections).toEqual([
      { title: "Yopiq", correct: 1, total: 1, raw: 1.5, maxRaw: 1.5 },
      { title: "Ochiq", correct: 0, total: 1, raw: 0, maxRaw: 3 },
    ]);
    expect(r.items.map((i) => [i.section, i.result, i.points])).toEqual([
      [0, "CORRECT", 1.5],
      [1, "WRONG", 0],
    ]);
    const row = ((await f.call("GET", "/mocks", s.headers)).json() as StudentMockRow[]).find(
      (x) => x.id === m.id,
    );
    expect(row?.my).toEqual({ started: true, submitted: true, scaled: 50, grade: "C" });
  });

  it("kirishsiz o'quvchiga 403, ochilmagan mock 409, boshlamaganga yopilgach 0", async () => {
    const m = await mock(2 * f.HOUR, f.HOUR);
    const locked = await f.student(false);
    const open = await mock();
    expect((await begin(locked.headers, open.id)).json()).toMatchObject({ code: "LOCKED" });
    const s = await f.student();
    expect((await begin(s.headers, m.id)).statusCode).toBe(409);
    await f.prisma.mockTest.update({
      where: { id: open.id },
      data: { closesAt: new Date(Date.now() - 1000) },
    });
    const row = ((await f.call("GET", "/mocks", s.headers)).json() as StudentMockRow[]).find(
      (x) => x.id === open.id,
    );
    expect(row).toMatchObject({ status: "CLOSED", my: { started: false, scaled: 0, grade: null } });
  });

  it("BR-T01: mock yechilayotganda yordamchi o'chiq", async () => {
    testAi.reply = () => "Javob";
    const m = await mock();
    const s = await f.student();
    const chat = (await f.call("POST", "/tutor/chats", s.headers, { mode: "FREE" })).json();
    expect(
      (await f.call("POST", `/tutor/chats/${chat.id}/messages`, s.headers, { text: "Salom" })).statusCode,
    ).toBe(200);
    const a = (await begin(s.headers, m.id)).json() as MockOpen;
    const blocked = await f.call("POST", `/tutor/chats/${chat.id}/messages`, s.headers, { text: "Salom" });
    expect(blocked.json()).toMatchObject({ code: "AI_BLOCKED" });
    await f.call("POST", `/mock-attempts/${a.id}/submit`, s.headers);
    expect(
      (await f.call("POST", `/tutor/chats/${chat.id}/messages`, s.headers, { text: "Salom" })).statusCode,
    ).toBe(200);
  });

  it("T-053, T-082: oyna yopilganda vaqti o'tgan urinish topshiriladi, ball qo'yiladi, o'quvchi va ota-onaga xabar boradi", async () => {
    const m = await mock();
    const s = await f.student();
    // T-082: tasdiqlangan ota-ona
    const parent = await f.student(false);
    await f.prisma.user.update({ where: { id: parent.id }, data: { role: "PARENT" } });
    const child = await f.prisma.studentProfile.findUniqueOrThrow({
      where: { userId: s.id },
      select: { id: true },
    });
    await f.prisma.parentLink.create({
      data: { parentId: parent.id, studentId: child.id, status: "APPROVED", phone: "998900000000" },
    });
    const a = (await begin(s.headers, m.id)).json() as MockOpen;
    await f.call("PUT", `/mock-attempts/${a.id}/answers/${m.numeric}`, s.headers, {
      response: { value: "0.75" },
    });
    const closesAt = new Date(Date.now() - 1000);
    await f.prisma.mockTest.update({ where: { id: m.id }, data: { closesAt } });
    await f.prisma.mockAttempt.update({ where: { id: a.id }, data: { deadline: closesAt } });
    await f.app.get(MockScheduler).close(new Date());
    await f.app.get(MockScheduler).close(new Date());

    const saved = await f.prisma.mockAttempt.findUniqueOrThrow({ where: { id: a.id } });
    expect(saved).toMatchObject({ raw: 3, scaled: 50 });
    expect(saved.submittedAt?.toISOString()).toBe(closesAt.toISOString());
    expect((await f.prisma.mockTest.findUniqueOrThrow({ where: { id: m.id } })).raschN).toBeNull();
    const r = (await f.call("GET", `/mock-attempts/${a.id}`, s.headers)).json() as MockResult;
    expect(r).toMatchObject({ scaled: 50, grade: "C", approx: true });
    const sent = f.messagesTo(s.telegramId).filter((t) => t.includes("Sinov mock"));
    expect(sent).toEqual([expect.stringContaining("<b>50/75</b>, daraja <b>C</b>")]);
    expect(f.messagesTo(parent.telegramId).filter((t) => t.includes("Sinov mock"))).toEqual([
      expect.stringMatching(
        /sinov imtihonida \(Sinov mock.*\) <b>75 balldan 50 ball<\/b> oldi, darajasi <b>C<\/b>\. Bu dastlabki natija\./,
      ),
    ]);
  });

  it("T-053b: ustoz natijalarni ko'radi: ball bo'yicha, bo'limlar, usul; o'quvchiga 403", async () => {
    const m = await mock();
    const [s1, s2] = [await f.student(), await f.student()];
    const a1 = (await begin(s1.headers, m.id)).json() as MockOpen;
    await f.call("PUT", `/mock-attempts/${a1.id}/answers/${m.numeric}`, s1.headers, {
      response: { value: "3/4" },
    });
    await f.call("POST", `/mock-attempts/${a1.id}/submit`, s1.headers);
    await begin(s2.headers, m.id);
    const url = `/admin/mocks/${m.id}/results`;
    const open = (await f.call("GET", url, f.teacher)).json() as AdminMockResults;
    expect(open).toMatchObject({
      method: "OPEN",
      submitted: 1,
      maxRaw: 4.5,
      scaleMax: 75,
      sectionTitles: ["Yopiq", "Ochiq"],
    });
    expect(open.rows.map((r) => [r.raw, r.scaled, r.grade, r.sections])).toEqual([
      [3, 50, "C", [0, 3]],
      [null, null, null, []],
    ]);
    expect((await f.call("GET", url, s1.headers)).statusCode).toBe(403);
    await f.prisma.mockTest.update({ where: { id: m.id }, data: { closesAt: new Date(Date.now() - 1000) } });
    await f.prisma.mockAttempt.updateMany({
      where: { mockTestId: m.id },
      data: { deadline: new Date(Date.now() - 1000) },
    });
    await f.app.get(MockScheduler).close(new Date());
    const closed = (await f.call("GET", url, f.teacher)).json() as AdminMockResults;
    expect(closed).toMatchObject({ method: "APPROX", submitted: 2 });
  });
});

describe("O'quvchi kartasi va ota-ona kabinetida mock (T-112, T-114)", () => {
  it("faqat oynasi yopilgan mock: shkala balli (kalibrlanmasa dastlabki), daraja; ochig'i ko'rinmaydi", async () => {
    const s = await f.student();
    const closed = await mock();
    const open = await mock();
    for (const m of [closed, open])
      await f.prisma.mockAttempt.create({
        data: {
          mockTestId: m.id,
          userId: s.id,
          deadline: new Date(),
          submittedAt: new Date(),
          raw: 1.5,
          answers: { create: { questionId: m.single, section: 0, order: 0, result: "CORRECT" } },
        },
      });
    await f.prisma.mockTest.update({
      where: { id: closed.id },
      data: { opensAt: new Date(Date.now() - 2 * f.HOUR), closesAt: new Date(Date.now() - 1000) },
    });

    const card = (await f.call("GET", `/admin/students/${s.id}`, f.teacher)).json() as AdminStudentCard;
    // 2 savoldan 1 tasi to'g'ri → 75 lik shkalada 50, daraja C (≥ 20)
    const expected = [
      expect.objectContaining({ id: closed.id, scaled: 50, scaleMax: 75, grade: "C", approx: true }),
    ];
    expect(card.mocks).toEqual(expected);

    // T-114: tasdiqlangan ota-ona kabinetida ham xuddi shu natija
    const parent = await f.student(false);
    await f.prisma.user.update({ where: { id: parent.id }, data: { role: "PARENT" } });
    const child = await f.prisma.studentProfile.findUniqueOrThrow({
      where: { userId: s.id },
      select: { id: true },
    });
    await f.prisma.parentLink.create({
      data: { parentId: parent.id, studentId: child.id, status: "APPROVED", phone: "998900000002" },
    });
    const summary = (await f.call("GET", `/me/children/${child.id}`, parent.headers)).json() as ChildSummary;
    expect(summary.mocks).toEqual(expected);
  });
});
