import type { ChildProgress } from "@samarqand/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ParentWeekReport } from "../src/parents/parent-week-report";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
const groupIds: string[] = [];
const DAY = 24 * 3600_000;
const clearKeys = () => f.prisma.appSetting.deleteMany({ where: { key: { startsWith: "parentweek:" } } });

beforeAll(async () => {
  f = await weeklyFixture();
  await clearKeys();
});
afterAll(async () => {
  await f.prisma.group.deleteMany({ where: { id: { in: groupIds } } });
  await clearKeys();
  await f.cleanup();
});

/** Shu haftaning dushanbasi (Toshkent kuni, UTC 00:00) va yakshanba kechqurun hh:mm */
const local = new Date(Date.now() + 5 * 3600_000);
const monday = new Date(
  Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - ((local.getUTCDay() + 6) % 7)),
);
const sunday = (h: number, m = 0) => new Date(monday.getTime() + 6 * DAY + (h - 5) * 3600_000 + m * 60_000);
const date = (i: number) => new Date(monday.getTime() + i * DAY);
const MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];
/** "4-dekabr" */
const dm = (i: number) => `${date(i).getUTCDate()}-${MONTHS[date(i).getUTCMonth()]}`;

async function family(status: "APPROVED" | "PENDING" = "APPROVED") {
  const child = await f.student();
  const parent = await f.student(false);
  const user = await f.prisma.user.update({ where: { id: parent.id }, data: { role: "PARENT" } });
  const profile = await f.prisma.studentProfile.findUniqueOrThrow({ where: { userId: child.id } });
  await f.prisma.parentLink.create({
    data: { parentId: parent.id, studentId: profile.id, status, phone: "998900000000" },
  });
  return { child, parent, studentId: profile.id, tg: user.telegramId ?? 0n };
}

async function lessons(userId: string) {
  const g = await f.prisma.group.create({ data: { name: "Hisobot guruhi" } });
  groupIds.push(g.id);
  const at = (i: number) => ({ groupId: g.id, userId, date: date(i) });
  await f.prisma.attendance.createMany({
    data: [
      { ...at(-60), status: "PRESENT", homework: "DONE" },
      { ...at(0), status: "PRESENT", homework: "DONE", note: "Ichki izoh" },
      { ...at(2), status: "LATE", homework: "NOT_DONE" },
      { ...at(4), status: "ABSENT" },
    ],
  });
}

describe("Ota-onaga haftalik hisobot (T-355)", () => {
  it("BR-PA03: yakshanba 19:00 dan keyin bir marta: kunlari bilan, oy va butun davr; yozuvsiz va kutilayotganga yo'q", async () => {
    const a = await family();
    await lessons(a.child.id);
    const quiet = await family();
    const pending = await family("PENDING");
    await lessons(pending.child.id);
    const report = f.app.get(ParentWeekReport);
    const before = { quiet: f.messagesTo(quiet.tg).length, pending: f.messagesTo(pending.tg).length };
    const got = () => f.messagesTo(a.tg).filter((m) => m.includes("bu hafta ("));

    expect(await report.tick(sunday(18, 59))).toBe(0);
    expect(await report.tick(new Date(sunday(20).getTime() - DAY))).toBe(0);
    expect(got()).toHaveLength(0);

    await report.tick(sunday(19, 1));
    await report.tick(sunday(19, 2));
    expect(got()).toHaveLength(1);
    const text = got()[0] ?? "";
    // Oddiy tilda: kunlar to'liq nomi va sanasi bilan, kasrsiz
    expect(text).toContain(
      `3 ta darsdan 2 tasiga keldi. Juma, ${dm(4)} kelmadi. Chorshanba, ${dm(2)} kechikib keldi.`,
    );
    expect(text).toContain(`2 ta vazifadan 1 tasini qildi. Chorshanba, ${dm(2)}dagi vazifa qilinmagan.`);
    expect(text).toContain("Boshidan beri darslarning 75% iga keldi, vazifalarning 67% ini qildi.");
    // BR-G03: ota-onaga yuborilmagan izoh hisobotda ham yo'q
    expect(text).not.toContain("Ichki izoh");
    expect(f.messagesTo(quiet.tg)).toHaveLength(before.quiet);
    expect(f.messagesTo(pending.tg)).toHaveLength(before.pending);
  });

  it("BR-PA02: butun davr birinchi yozuvdan boshlanadi, oylar tarixi uzilmaydi", async () => {
    const a = await family();
    await lessons(a.child.id);
    const b = (
      await f.call("GET", `/me/children/${a.studentId}/progress`, a.parent.headers)
    ).json() as ChildProgress;
    expect(b.total).toMatchObject({
      start: date(-60).toISOString().slice(0, 10),
      attendance: { came: 3, late: 1, absent: 1 },
      homework: { done: 2, partial: 0, notDone: 1 },
    });
    expect(b.history.length).toBeGreaterThanOrEqual(2);
    expect(b.history[0]?.start).toBe(`${b.total.start.slice(0, 7)}-01`);
  });
});
