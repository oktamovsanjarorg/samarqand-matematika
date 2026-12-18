import { describe, expect, it } from "vitest";
import { accessPlan, dayLabel, isRecent, thisMonth, untilLabel, uzDay } from "./today";

// Toshkent: 17-dekabr (payshanba), 15:00
const NOW = new Date("2026-12-17T10:00:00Z");
const access = { full: false, accepted: true, parentApproved: false, paid: false, mode: "AUTO" as const };

describe("Bugun sahifasi hisoblari", () => {
  it("kun nomi Toshkent bo'yicha", () => {
    expect(uzDay("2026-12-05")).toBe("5-dekabr");
    expect(dayLabel("2026-12-17", NOW)).toBe("Bugun");
    expect(dayLabel("2026-12-18", NOW)).toBe("Ertaga");
    expect(dayLabel("2026-12-19", NOW)).toBe("Shanba, 19-dekabr");
    // 20:00 UTC = Toshkentda ertasi 01:00
    expect(dayLabel("2026-12-18", new Date("2026-12-17T20:00:00Z"))).toBe("Bugun");
  });

  it("test muddati", () => {
    expect(untilLabel("2026-12-18T15:00:00Z", NOW)).toBe("ertaga 20:00 gacha");
    expect(untilLabel("2026-12-21T15:00:00Z", NOW)).toBe("21-dekabr 20:00 gacha");
  });

  it("shu oy darslari eskisidan yangisiga; yangilik chegarasi", () => {
    const row = (date: string) => ({ date, status: "PRESENT" as const, homework: null, note: null });
    const rows = [row("2026-12-15"), row("2026-12-01"), row("2026-11-29")];
    expect(thisMonth(rows, NOW).map((r) => r.date)).toEqual(["2026-12-01", "2026-12-15"]);
    expect(isRecent("2026-12-01", NOW, 30)).toBe(true);
    expect(isRecent("2026-11-01", NOW, 30)).toBe(false);
    expect(isRecent("", NOW, 30)).toBe(false);
  });

  it("BR-A04: keyingi qadam: avval ota-ona havolasi, keyin to'lov, keyin kutish", () => {
    expect(accessPlan(access, 0)).toEqual({ left: 2, action: "parent" });
    expect(accessPlan(access, 1).action).toBe("pay");
    expect(accessPlan({ ...access, parentApproved: true }, 0).action).toBe("pay");
    expect(accessPlan({ ...access, accepted: false, parentApproved: true, paid: true }, 0)).toEqual({
      left: 1,
      action: "wait",
    });
  });
});
