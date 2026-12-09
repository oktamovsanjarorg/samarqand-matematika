import type { ChildProgress, ChildSummary } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const quickIds: string[] = [];
const groupIds: string[] = [];
const DAY = 24 * 3600_000;

beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.quickTest.deleteMany({ where: { id: { in: quickIds } } });
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await f.cleanup();
});

async function parentOf(child: { id: string }, status: "APPROVED" | "PENDING" = "APPROVED") {
  const p = await f.student(false);
  await f.prisma.user.update({ where: { id: p.id }, data: { role: "PARENT" } });
  const profile = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: child.id } });
  await f.prisma.parentLink.create({
    data: { parentId: p.id, studentId: profile.id, status, phone: "998900000000" },
  });
  return { ...p, studentId: profile.id };
}

/** Topshirilgan tez test: natija siyosati va yopilish vaqti bilan */
async function quick(
  userId: string,
  q: { title: string; showResult: "NOW" | "AFTER_CLOSE" | "NEVER"; closesAt?: Date; score: number },
) {
  const t = await f.prisma.quickTest.create({
    data: {
      title: q.title,
      questionCount: 10,
      sections: [],
      showResult: q.showResult,
      closesAt: q.closesAt ?? null,
      publishedAt: new Date(),
      attempts: { create: { userId, submittedAt: new Date(), score: q.score, maxScore: 10 } },
    },
  });
  quickIds.push(t.id);
}

describe("farzandning o'sishi (T-350)", () => {
  it("BR-PA01: ruxsat yo'q: begona va kutilayotgan ota-ona 404, o'quvchi 403, mehmon 401", async () => {
    const child = await f.student();
    const pending = await parentOf(child, "PENDING");
    const other = await parentOf(await f.student());
    const url = `/me/children/${pending.studentId}/progress`;
    expect((await f.call("GET", url, pending.headers)).statusCode).toBe(404);
    expect((await f.call("GET", url, other.headers)).statusCode).toBe(404);
    expect((await f.call("GET", url, child.headers)).statusCode).toBe(403);
    expect((await f.call("GET", url, {})).statusCode).toBe(401);
  });

  it("BR-PA02, BR-QT01: joriy hafta va oy; yopiq siyosatdagi tez test natijasi chiqmaydi", async () => {
    const child = await f.student();
    const p = await parentOf(child);
    await quick(child.id, { title: "Darhol", showResult: "NOW", score: 8 });
    const past = new Date(Date.now() - 1000);
    await quick(child.id, { title: "Yopilgan", showResult: "AFTER_CLOSE", closesAt: past, score: 6 });
    const later = new Date(Date.now() + DAY);
    await quick(child.id, { title: "Hali ochiq", showResult: "AFTER_CLOSE", closesAt: later, score: 1 });
    await quick(child.id, { title: "Yashirin", showResult: "NEVER", score: 2 });
    const g = await f.prisma.group.create({ data: { name: "Osish guruhi" } });
    groupIds.push(g.id);
    const today = new Date(new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10));
    await f.prisma.attendance.create({
      data: {
        groupId: g.id,
        userId: child.id,
        date: today,
        status: "LATE",
        homework: "DONE",
        note: "Ichki izoh",
      },
    });

    const res = await f.call("GET", `/me/children/${p.studentId}/progress`, p.headers);
    expect(res.statusCode).toBe(200);
    const b = res.json() as ChildProgress;
    expect([b.weeks.length, b.months.length]).toEqual([8, 6]);
    const now = {
      tests: 2,
      averagePercent: 70,
      attendance: { came: 1, late: 1, absent: 0 },
      homework: { done: 1, partial: 0, notDone: 0 },
    };
    expect(b.weeks.at(-1)).toMatchObject(now);
    expect(b.months.at(-1)).toMatchObject(now);
    // BR-G03: ota-onaga yuborilmagan izoh kundalikda ham chiqmaydi
    expect(b.days).toEqual([
      { date: today.toISOString().slice(0, 10), status: "LATE", homework: "DONE", note: null },
    ]);
    expect(b.results.map((r) => r.title).sort()).toEqual(["Darhol", "Yopilgan"]);

    const s = (await f.call("GET", `/me/children/${p.studentId}`, p.headers)).json() as ChildSummary;
    expect(s.quick.map((r) => r.title).sort()).toEqual(["Darhol", "Yopilgan"]);
  });

  it("BR-W08, BR-G04: ochiq haftalik va e'lon qilinmagan offline natija chiqmaydi; topshirilmagani belgilanadi", async () => {
    const q = await f.questions();
    const [open, missed] = [await f.weekly(q), await f.weekly(q)];
    const child = await f.student();
    await f.prisma.user.update({
      where: { id: child.id },
      data: { createdAt: new Date(Date.now() - 2 * DAY) },
    });
    const p = await parentOf(child);
    await f.prisma.weeklyAttempt.create({
      data: { weeklyTestId: open, userId: child.id, submittedAt: new Date(), correct: 2 },
    });
    await f.prisma.weeklyTest.update({
      where: { id: missed },
      data: { closesAt: new Date(Date.now() - 1000) },
    });
    const offline = await f.prisma.offlineTest.create({
      data: {
        title: "Elon qilinmagan",
        date: new Date(),
        format: "matrix",
        questionCount: 1,
        rasch: {},
        scaleMax: 1,
        results: {
          create: {
            userId: child.id,
            line: 1,
            name: "A",
            answers: "c",
            correct: 1,
            wrong: 0,
            blank: 0,
            percent: 100,
            score: 1,
          },
        },
      },
    });
    const b = (
      await f.call("GET", `/me/children/${p.studentId}/progress`, p.headers)
    ).json() as ChildProgress;
    await f.prisma.offlineTest.delete({ where: { id: offline.id } });
    const keys = b.results.map((r) => r.key);
    expect(keys).not.toContain(`weekly-${open}`);
    expect(b.results.some((r) => r.kind === "offline")).toBe(false);
    expect(b.results.find((r) => r.key === `weekly-${missed}`)).toMatchObject({
      missed: true,
      percent: null,
    });
    expect(b.weeks.at(-1)).toMatchObject({ tests: 0, averagePercent: null });
  });
});
