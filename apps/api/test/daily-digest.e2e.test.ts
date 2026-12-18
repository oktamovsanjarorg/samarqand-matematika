import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DailyDigest } from "../src/dashboard/daily-digest";
import { dailyDigestNote } from "../src/notify/messages";
import { noteHtml } from "../src/notify/note";
import { weeklyFixture } from "./weekly-fixture";

let f: Awaited<ReturnType<typeof weeklyFixture>>;
beforeAll(async () => {
  f = await weeklyFixture();
});
afterAll(async () => {
  await f.prisma.appSetting.deleteMany({ where: { key: { startsWith: "digest:2031-" } } });
  await f.cleanup();
});

const empty = {
  newStudents: 0,
  pendingParents: 0,
  pendingPayments: 0,
  unmatchedOffline: 0,
  review: [],
  messages: 0,
  backupStaleSince: null,
};

const today = { date: new Date("2026-12-17T03:00:00Z"), lessons: [] };

describe("ertalabki xulosa (T-139)", () => {
  it("faqat noldan katta ishlar; hammasi 0 bo'lsa xabar yo'q", () => {
    expect(dailyDigestNote(empty, today)).toBeNull();
    const todo = {
      ...empty,
      newStudents: 2,
      review: [
        { testId: "a", title: "1-hafta", count: 3 },
        { testId: "b", title: "2-hafta", count: 1 },
      ],
    };
    expect(dailyDigestNote(todo, { ...today, lessons: ["09:00", "16:00", null] })).toEqual({
      title: "☀️ Bugun, 17-dekabr",
      rows: [
        ["Darslar", "3 ta: 09:00, 16:00"],
        ["Yangi oʻquvchi", "2 ta"],
        ["Tekshirilmagan yechim", "4 ta"],
      ],
      warnings: [],
    });
  });

  it("T-145: zaxira eskirgan bo'lsa birinchi qatorda, boshqa ish bo'lmasa ham", () => {
    const note = dailyDigestNote({ ...empty, backupStaleSince: "2031-03-03T22:00:00Z" }, today);
    expect(note && noteHtml(note)).toBe(
      "<b>☀️ Bugun, 17-dekabr</b>\n⚠️ Zaxira nusxa 04-mart, 03:00 dan beri olinmagan: serverni tekshiring.",
    );
  });

  it("Toshkent 08:00 dan keyin kuniga bir marta ustozga, admin tugmasi bilan", async () => {
    // Qabul kutayotgan o'quvchi: kamida bitta ish bo'lsin
    const s = await f.student();
    await f.prisma.studentProfile.update({ where: { userId: s.id }, data: { acceptedAt: null } });
    const digest = f.app.get(DailyDigest);
    // 2031-03-05 07:59 Toshkent = 02:59 UTC: hali erta
    expect(await digest.tick(new Date("2031-03-05T02:59:00Z"))).toBe(false);
    const before = f.messagesTo(f.teacherTg).length;
    expect(await digest.tick(new Date("2031-03-05T03:00:00Z"))).toBe(true);
    const sent = f.messagesTo(f.teacherTg);
    expect(sent).toHaveLength(before + 1);
    expect(sent.at(-1)).toMatch(
      /^<b>☀️ Bugun, 5-mart<\/b>\n(Darslar: <b>[^<]+<\/b>\n)?Yangi oʻquvchi: <b>\d+ ta<\/b>/,
    );
    expect(f.buttonsTo(f.teacherTg).at(-1)).toMatchObject({ text: "Panelni ochish" });
    // Shu kuni qayta (yoki ikkinchi nusxa): yuborilmaydi
    expect(await digest.tick(new Date("2031-03-05T10:00:00Z"))).toBe(false);
    expect(f.messagesTo(f.teacherTg)).toHaveLength(before + 1);
    // Ertasi kuni yana
    expect(await digest.tick(new Date("2031-03-06T04:00:00Z"))).toBe(true);
  });
});
