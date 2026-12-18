import type { AdminStudentCard } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const groupIds: string[] = [];
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await f.cleanup();
});

describe("admin o'quvchi kartasi (T-068)", () => {
  it("bitta javobda: o'quvchi, kirish, e'tibor sababi, guruh, statistika", async () => {
    const s = await f.student(true);
    const g = await f.prisma.group.create({ data: { name: "Karta guruhi" } });
    groupIds.push(g.id);
    await f.prisma.studentProfile.update({
      where: { userId: s.id },
      data: { acceptedAt: new Date(), fullName: "Karta Egasi", groupId: g.id },
    });
    await f.prisma.user.update({
      where: { id: s.id },
      data: { lastSeenAt: new Date(Date.now() - 8 * 24 * 3600_000) },
    });

    const res = await f.call("GET", `/admin/students/${s.id}`, f.teacher);
    expect(res.statusCode).toBe(200);
    const card = res.json() as AdminStudentCard;
    expect(card.student).toMatchObject({
      id: s.id,
      fullName: "Karta Egasi",
      groupName: "Karta guruhi",
      accessMode: "FREE",
    });
    expect(card.access).toMatchObject({ full: true, accepted: true, mode: "FREE" });
    expect(card.reasons).toContainEqual({ code: "INACTIVE", text: "8 kundan beri ilovaga kirmagan" });
    expect(card.school.group).toEqual({ name: "Karta guruhi", schedule: null });
    expect(card.school.attendance).toEqual([]);
    expect(card.stats).toMatchObject({ tests: 0, averagePercent: null });
    expect(card.weak).toEqual([]);
    expect(card.offline).toEqual([]);
    expect(card.paidUntil).toBeNull();
  });

  it("T-094: faol obuna qachongacha: uzaytirilgan bo'lsa eng oxirgisi, tugagani hisobga olinmaydi", async () => {
    const s = await f.student(false);
    const plan = await f.prisma.plan.create({
      data: { name: `Karta ${Date.now()}`, priceUzs: 1, durationDays: 30 },
    });
    const day = 86_400_000;
    const at = (d: number) => new Date(Date.now() + d * day);
    await f.prisma.subscription.createMany({
      data: [
        { userId: s.id, planId: plan.id, startsAt: at(-40), endsAt: at(-10) },
        { userId: s.id, planId: plan.id, startsAt: at(-10), endsAt: at(20) },
        { userId: s.id, planId: plan.id, startsAt: at(20), endsAt: at(50) },
      ],
    });
    const card = (await f.call("GET", `/admin/students/${s.id}`, f.teacher)).json() as AdminStudentCard;
    expect(new Date(card.paidUntil ?? 0).getTime()).toBeCloseTo(at(50).getTime(), -4);
    await f.prisma.subscription.deleteMany({ where: { userId: s.id } });
    await f.prisma.plan.delete({ where: { id: plan.id } });
  });

  it("T-111: kartada yopilgan haftalik (o'rni bilan) va oxirgi cheklar", async () => {
    const s = await f.student();
    const id = await f.weekly(await f.questions());
    await f.prisma.weeklyAttempt.create({
      data: { weeklyTestId: id, userId: s.id, submittedAt: new Date(), correct: 1 },
    });
    await f.prisma.weeklyTest.update({
      where: { id },
      data: { opensAt: new Date(Date.now() - 3600_000), closesAt: new Date() },
    });
    const plan = await f.prisma.plan.create({
      data: { name: `Tarix ${Date.now()}`, priceUzs: 1000, durationDays: 30 },
    });
    await f.prisma.payment.create({
      data: { userId: s.id, planId: plan.id, amountUzs: 1000, status: "REJECTED", reviewNote: "Summa kam" },
    });

    const card = (await f.call("GET", `/admin/students/${s.id}`, f.teacher)).json() as AdminStudentCard;
    expect(card.weekly[0]).toMatchObject({ id, submitted: true, place: 1, total: 2 });
    expect(card.payments).toEqual([
      expect.objectContaining({
        planName: plan.name,
        amountUzs: 1000,
        status: "REJECTED",
        reviewNote: "Summa kam",
      }),
    ]);
    await f.prisma.payment.deleteMany({ where: { userId: s.id } });
    await f.prisma.plan.delete({ where: { id: plan.id } });
  });

  it("kartada har davomat belgisi qaysi guruhda qo'yilgani bilan keladi (kartadan tuzatish uchun)", async () => {
    const s = await f.student();
    const g = await f.prisma.group.create({ data: { name: "Karta davomati" } });
    groupIds.push(g.id);
    const date = new Date(`${new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)}T00:00:00Z`);
    await f.prisma.attendance.create({ data: { groupId: g.id, userId: s.id, date, status: "ABSENT" } });
    const card = (await f.call("GET", `/admin/students/${s.id}`, f.teacher)).json() as AdminStudentCard;
    expect(card.school.attendance).toEqual([
      { date: date.toISOString().slice(0, 10), status: "ABSENT", homework: null, note: null, groupId: g.id },
    ]);
    // O'quvchining o'ziga guruh ID'si berilmaydi
    const mine = (await f.call("GET", "/me/school", s.headers)).json() as AdminStudentCard["school"];
    expect(mine.attendance[0]).not.toHaveProperty("groupId");
  });

  it("o'quvchi bo'lmagan id 404; o'quvchiga 403", async () => {
    const teacher = await f.prisma.user.findFirstOrThrow({
      where: { role: "TEACHER" },
      select: { id: true },
    });
    expect((await f.call("GET", `/admin/students/${teacher.id}`, f.teacher)).statusCode).toBe(404);
    const s = await f.student();
    expect((await f.call("GET", `/admin/students/${s.id}`, s.headers)).statusCode).toBe(403);
  });
});
