import type {
  AdminQuickResults,
  AdminQuickTestDetail,
  QuickAttemptView,
  QuickResultView,
  StudentQuickRow,
} from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NotifyService } from "../src/notify/notify.service";
import { QuickAudience } from "../src/quick/quick-audience";
import { QuickScheduler } from "../src/quick/quick-scheduler";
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

/** 1-3 variantli (1 ball), 4-5 son (2 ball); kalit: a, b, c, 12, 3/4 */
async function quickTest(extra: object = {}, publish = true) {
  const res = await f.call("POST", "/admin/quick-tests", f.teacher, {
    title: "Tez sinov",
    questionCount: 5,
    sections: [
      { title: "Test", from: 1, to: 3, type: "choice", options: 4, points: 1 },
      { title: "Hisob", from: 4, to: 5, type: "numeric", options: 4, points: 2 },
    ],
    ...extra,
  });
  expect(res.statusCode).toBe(201);
  const id = res.json().id as string;
  tests.push(id);
  const key = [
    { t: "choice", v: ["a"] },
    { t: "choice", v: ["b"] },
    { t: "choice", v: ["c"] },
    { t: "numeric", v: "12" },
    { t: "numeric", v: "3/4" },
  ];
  expect((await f.call("PUT", `/admin/quick-tests/${id}/key`, f.teacher, { key })).statusCode).toBe(200);
  const page = await f.app.inject({
    method: "POST",
    url: `/api/admin/quick-tests/${id}/pages`,
    headers: { ...f.teacher, "content-type": "image/jpeg" },
    payload: JPEG,
  });
  expect(page.json()).toEqual({ pageCount: 1 });
  if (publish)
    expect((await f.call("POST", `/admin/quick-tests/${id}/publish`, f.teacher)).statusCode).toBe(200);
  return id;
}

describe("Tez test (T-334, T-338)", () => {
  it("ruxsat yo'q: o'quvchi admin API'ga, mehmon hech qayerga kira olmaydi", async () => {
    const s = await f.student();
    expect((await f.call("GET", "/admin/quick-tests", s.headers)).statusCode).toBe(403);
    expect((await f.call("POST", "/admin/quick-tests", s.headers, {})).statusCode).toBe(403);
    expect((await f.call("GET", "/quick-tests", {})).statusCode).toBe(401);
  });

  it("BR-QT06: kalitsiz yoki faylsiz test nashr qilinmaydi", async () => {
    const res = await f.call("POST", "/admin/quick-tests", f.teacher, {
      title: "Chala",
      questionCount: 3,
      sections: [{ from: 1, to: 3, type: "choice" }],
    });
    const id = res.json().id as string;
    tests.push(id);
    const pub = await f.call("POST", `/admin/quick-tests/${id}/publish`, f.teacher);
    expect(pub.statusCode).toBe(409);
    expect(pub.json().message).toBe("Kalitda 3 ta savol javobi yoʻq");
    const bad = await f.call("POST", "/admin/quick-tests", f.teacher, {
      title: "Bo'limsiz",
      questionCount: 5,
      sections: [{ from: 1, to: 3, type: "choice" }],
    });
    expect(bad.statusCode).toBe(400);
  });

  it("BR-QT01, BR-QT02: kalit o'quvchiga ketmaydi, vaqt server bo'yicha, bitta urinish, baholash", async () => {
    const id = await quickTest({ durationMin: 30 }, false);
    const s = await f.student();
    expect((await f.call("POST", `/admin/quick-tests/${id}/publish`, f.teacher)).json()).toMatchObject({
      sent: expect.any(Number),
    });
    const list = (await f.call("GET", "/quick-tests", s.headers)).json() as StudentQuickRow[];
    expect(list.find((t) => t.id === id)).toMatchObject({ window: "open", attempt: null, durationMin: 30 });
    expect(f.messagesTo(s.telegramId).some((m) => m.includes("Yangi test: <b>Tez sinov</b>"))).toBe(true);

    const a = (await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json() as QuickAttemptView;
    expect(JSON.stringify(a)).not.toMatch(/"t":"choice"|3\/4|"v"/);
    const left = new Date(a.deadlineAt ?? 0).getTime() - new Date(a.serverNow).getTime();
    expect(left).toBeGreaterThan(29 * 60_000);
    expect((await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json().id).toBe(a.id);
    expect((await f.call("GET", `/quick-tests/${id}/pages/1`, s.headers)).statusCode).toBe(200);

    const put = (q: number, value: string | null) =>
      f.call("PUT", `/quick-attempts/${a.id}/answers/${q}`, s.headers, { value });
    for (const [q, v] of [
      [1, "A"],
      [2, "в"],
      [4, "12"],
      [5, "0,75"],
    ] as const)
      expect((await put(q, v)).statusCode).toBe(204);
    expect((await put(9, "a")).statusCode).toBe(404);
    const other = await f.student();
    expect((await f.call("GET", `/quick-attempts/${a.id}`, other.headers)).statusCode).toBe(404);

    expect((await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers)).statusCode).toBe(200);
    expect((await put(3, "c")).statusCode).toBe(409);
    const r = (await f.call("GET", `/quick-attempts/${a.id}/result`, s.headers)).json() as QuickResultView;
    expect(r.grade).toMatchObject({ correct: 3, wrong: 1, blank: 1, score: 5, maxScore: 7 });
    expect(r.rank).toEqual({ place: 1, of: 1 });
    // Javoblar standart: test yopilgach (closesAt yo'q — ko'rsatilmaydi)
    expect(r.review).toBeNull();
  });

  it("BR-QT03, BR-QT04: kalit tuzatilsa va savol bekor qilinsa hamma qayta baholanadi", async () => {
    const id = await quickTest({ showAnswers: "NOW" });
    const s = await f.student();
    const a = (await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json() as QuickAttemptView;
    await f.call("PUT", `/quick-attempts/${a.id}/answers/2`, s.headers, { value: "d" });
    await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
    const before = (
      await f.call("GET", `/quick-attempts/${a.id}/result`, s.headers)
    ).json() as QuickResultView;
    expect(before.grade?.score).toBe(0);
    expect(before.review?.[1]).toMatchObject({
      q: 2,
      state: "wrong",
      yours: "d",
      expected: { t: "choice", v: ["b"] },
    });

    const t = (await f.call("GET", `/admin/quick-tests/${id}`, f.teacher)).json() as AdminQuickTestDetail;
    const key = t.key.map((k, i) => (i === 1 ? { t: "choice", v: ["b", "d"] } : i === 2 ? { t: "void" } : k));
    const upd = (await f.call("PUT", `/admin/quick-tests/${id}/key`, f.teacher, { key })).json();
    expect(upd.keyVersion).toBe(t.keyVersion + 1);
    const after = (
      await f.call("GET", `/quick-attempts/${a.id}/result`, s.headers)
    ).json() as QuickResultView;
    expect(after.grade?.score).toBe(2);
    const audit = await f.prisma.auditLog.findFirst({
      where: { entityId: id, action: "quick.key" },
      orderBy: { createdAt: "desc" },
    });
    expect(audit?.data).toMatchObject({ version: t.keyVersion + 1 });

    const res = (
      await f.call("GET", `/admin/quick-tests/${id}/results`, f.teacher)
    ).json() as AdminQuickResults;
    expect(res.rows[0]).toMatchObject({ score: 2, rank: 1 });
    expect(res.items[1]).toMatchObject({ q: 2, correctPct: 100 });
  });

  it("BR-QT02: bir vaqtda kelgan javoblar yo'qolmaydi, topshirilgach yozilmaydi", async () => {
    const id = await quickTest();
    const s = await f.student();
    const a = (await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json() as QuickAttemptView;
    const save = (q: number, value: string | null) =>
      f.call("PUT", `/quick-attempts/${a.id}/answers/${q}`, s.headers, { value });
    const values = ["a", "b", "c", "12", "3/4"];
    const saved = await Promise.all(values.map((v, i) => save(i + 1, v)));
    expect(saved.map((r) => r.statusCode)).toEqual([204, 204, 204, 204, 204]);
    await Promise.all([save(1, null), save(2, "d")]);
    const view = (await f.call("GET", `/quick-attempts/${a.id}`, s.headers)).json() as QuickAttemptView;
    expect(view.answers).toEqual({ "2": "d", "3": "c", "4": "12", "5": "3/4" });
    await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
    expect((await save(1, "a")).statusCode).toBe(409);
  });

  describe("T-341: kalit tuzatilgach o'quvchiga xabar", () => {
    type Student = Awaited<ReturnType<typeof f.student>>;
    const updates = (s: Student) =>
      f.messagesTo(s.telegramId).filter((m) => m.includes("Natijangiz yangilandi"));
    /** 2-savolga javob yozib topshiradi (kalitda "b") */
    const answer2 = async (id: string, value: string) => {
      const s = await f.student();
      const a = (await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json() as QuickAttemptView;
      await f.call("PUT", `/quick-attempts/${a.id}/answers/2`, s.headers, { value });
      await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
      return { s, attemptId: a.id };
    };
    /** 2-savolda "d" ham qabul qilinadi */
    const acceptD = async (id: string) => {
      const t = (await f.call("GET", `/admin/quick-tests/${id}`, f.teacher)).json() as AdminQuickTestDetail;
      const key = t.key.map((k, i) => (i === 1 ? { t: "choice", v: ["b", "d"] } : k));
      const res = await f.call("PUT", `/admin/quick-tests/${id}/key`, f.teacher, { key });
      expect(res.statusCode).toBe(200);
      await settle();
    };
    /** T-385: xabarlar fonda ketadi */
    const settle = () => f.app.get(QuickAudience).settled();

    it("BR-QT03: faqat balli o'zgarganga, eski va yangi ball bilan, bir marta boradi", async () => {
      const id = await quickTest();
      const changed = await answer2(id, "d");
      const same = await answer2(id, "b");
      await acceptD(id);
      expect(updates(changed.s)).toHaveLength(1);
      expect(updates(changed.s)[0]).toContain("<b>Tez sinov</b>");
      expect(updates(changed.s)[0]).toContain("Ball: 0 → <b>1</b> (7 dan)");
      expect(updates(same.s)).toHaveLength(0);
      // Kalit o'zgarmasa qayta baholash ham, xabar ham yo'q
      await acceptD(id);
      expect(updates(changed.s)).toHaveLength(1);
    });

    it("BR-QT01, BR-QT03: natija hali yopiq bo'lsa yoki test nashrdan olingan bo'lsa xabar bormaydi", async () => {
      const hidden = await quickTest({ showResult: "AFTER_CLOSE" });
      const a = await answer2(hidden, "d");
      await acceptD(hidden);
      expect(updates(a.s)).toHaveLength(0);

      const draft = await quickTest();
      const b = await answer2(draft, "d");
      await f.call("POST", `/admin/quick-tests/${draft}/unpublish`, f.teacher);
      await acceptD(draft);
      expect(updates(b.s)).toHaveLength(0);
      // Xabar ketmasa ham ball yangilangan
      const row = await f.prisma.quickAttempt.findUniqueOrThrow({ where: { id: b.attemptId } });
      expect(row.score).toBe(1);
    });

    it("BR-QT03: bo'lim bali o'zgarsa kalit versiyasi oshadi va xabar boradi, nomi o'zgarsa yo'q", async () => {
      const id = await quickTest();
      const { s } = await answer2(id, "b");
      const t = (await f.call("GET", `/admin/quick-tests/${id}`, f.teacher)).json() as AdminQuickTestDetail;
      const body = { title: "Yangi nom", questionCount: t.questionCount, sections: t.sections };
      const renamed = await f.call("PUT", `/admin/quick-tests/${id}`, f.teacher, body);
      expect(renamed.json()).toMatchObject({ title: "Yangi nom", keyVersion: t.keyVersion });
      expect(updates(s)).toHaveLength(0);

      const sections = t.sections.map((x, i) => (i === 0 ? { ...x, points: 3 } : x));
      const upd = await f.call("PUT", `/admin/quick-tests/${id}`, f.teacher, { ...body, sections });
      expect(upd.json().keyVersion).toBe(t.keyVersion + 1);
      await settle();
      expect(updates(s)).toHaveLength(1);
      expect(updates(s)[0]).toContain("Ball: 1 (7 dan) → <b>3</b> (13 dan)");
    });

    it("T-385: saqlash xabarlar yuborilishini kutmaydi; ball darhol yangilangan, xabar keyin boradi", async () => {
      const id = await quickTest();
      const { s, attemptId } = await answer2(id, "d");
      const notify = f.app.get(NotifyService);
      const real = notify.toUser.bind(notify);
      let release!: () => void;
      const gate = new Promise<void>((r) => (release = r));
      const spy = vi.spyOn(notify, "toUser").mockImplementation(async (...args) => {
        await gate;
        return real(...args);
      });
      try {
        const t = (await f.call("GET", `/admin/quick-tests/${id}`, f.teacher)).json() as AdminQuickTestDetail;
        const key = t.key.map((k, i) => (i === 1 ? { t: "choice", v: ["b", "d"] } : k));
        // Yuborish to'xtab turgan bo'lsa ham javob keladi
        const res = await f.call("PUT", `/admin/quick-tests/${id}/key`, f.teacher, { key });
        expect(res.statusCode).toBe(200);
        const row = await f.prisma.quickAttempt.findUniqueOrThrow({ where: { id: attemptId } });
        expect(row.score).toBe(1);
        expect(updates(s)).toHaveLength(0);
        release();
        await settle();
        expect(updates(s)).toHaveLength(1);
      } finally {
        release();
        spy.mockRestore();
      }
    });
  });

  it("BR-QT05: boshqa guruhga ochilgan test ko'rinmaydi; natija yopilgach siyosati", async () => {
    const g = (await f.call("POST", "/admin/groups", f.teacher, { name: "Tez guruh" })).json() as {
      id: string;
    };
    const id = await quickTest({ groupIds: [g.id], showResult: "AFTER_CLOSE" });
    const s = await f.student();
    expect(
      ((await f.call("GET", "/quick-tests", s.headers)).json() as StudentQuickRow[]).some((t) => t.id === id),
    ).toBe(false);
    expect((await f.call("POST", `/quick-tests/${id}/start`, s.headers)).statusCode).toBe(403);
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { groupId: g.id } });
    const a = (await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json() as QuickAttemptView;
    await f.call("POST", `/quick-attempts/${a.id}/submit`, s.headers);
    const r = (await f.call("GET", `/quick-attempts/${a.id}/result`, s.headers)).json() as QuickResultView;
    expect(r).toMatchObject({ grade: null, resultHint: "Natijani test yopilgach chiqadi" });
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { groupId: null } });
    await f.prisma.group.delete({ where: { id: g.id } });
  });

  it("ochilmagan test boshlanmaydi va sahifasi ko'rinmaydi", async () => {
    const id = await quickTest({ opensAt: f.at(f.HOUR), closesAt: f.at(2 * f.HOUR) });
    const s = await f.student();
    expect((await f.call("POST", `/quick-tests/${id}/start`, s.headers)).statusCode).toBe(409);
    expect((await f.call("GET", `/quick-tests/${id}/pages/1`, s.headers)).statusCode).toBe(409);
  });

  it("BR-QT02: o'quvchi ilovani yopib ketsa ham muddati o'tgan urinish server tomonida topshiriladi", async () => {
    const id = await quickTest({ durationMin: 20 });
    const s = await f.student();
    const a = (await f.call("POST", `/quick-tests/${id}/start`, s.headers)).json() as QuickAttemptView;
    await f.call("PUT", `/quick-attempts/${a.id}/answers/1`, s.headers, { value: "a" });
    const deadline = new Date(Date.now() - 60_000);
    await f.prisma.quickAttempt.update({ where: { id: a.id }, data: { deadlineAt: deadline } });
    await f.app.get(QuickScheduler).tick(new Date());
    const row = await f.prisma.quickAttempt.findUniqueOrThrow({ where: { id: a.id } });
    expect(row).toMatchObject({ submittedAt: deadline, score: 1 });
  });
});
