import type { TodayLesson } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { lessonState, pickHero, tashkentMinutes } from "./lesson-now";

const l = (groupId: string, time: string | null, marked = 0, members = 10): TodayLesson => ({
  groupId,
  name: groupId,
  time,
  members,
  marked,
});

describe("R-06 Bugun: hozirgi dars", () => {
  it("Toshkent vaqti: UTC 11:30 → 16:30", () => {
    expect(tashkentMinutes(new Date("2026-12-17T11:30:00Z"))).toBe(16 * 60 + 30);
  });

  it("boshlangan va davomati olinmagan darslardan eng oxirgisi: Hozir dars", () => {
    const list = [l("a", "09:00"), l("b", "16:00"), l("c", "18:00")];
    expect(pickHero(list, 16 * 60 + 10)).toEqual({ kind: "now", lesson: list[1] });
    // Ertalabki dars davomati olinmagan bo'lsa ham, kechqurun hozirgisi tepada
    expect(pickHero(list, 18 * 60 + 5)).toEqual({ kind: "now", lesson: list[2] });
  });

  it("hali boshlanmagan: eng yaqin Keyingi dars", () => {
    const list = [l("a", "09:00", 10), l("b", "16:00")];
    expect(pickHero(list, 12 * 60)).toEqual({ kind: "next", lesson: list[1] });
  });

  it("vaqti yozilmagan dars hozirgi hisoblanadi", () => {
    expect(lessonState(l("a", null), 0)).toBe("now");
  });

  it("hammasida davomat olingan: kun yakuni; dars yo'q: blok yo'q", () => {
    const list = [l("a", "09:00", 18, 18), l("b", "16:00", 24, 24)];
    expect(pickHero(list, 20 * 60)).toEqual({ kind: "done", count: 2, students: 42 });
    expect(pickHero([], 600)).toBeNull();
  });

  it("a'zosi yo'q guruh davomati olingan hisoblanmaydi", () => {
    expect(lessonState(l("a", "09:00", 0, 0), 10 * 60)).toBe("now");
  });
});
