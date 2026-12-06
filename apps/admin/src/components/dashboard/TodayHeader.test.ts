import { describe, expect, it } from "vitest";
import { todayLabel } from "./TodayHeader";

describe("todayLabel (T-274)", () => {
  it("Toshkent vaqti bo'yicha: UTC 20:00 da Toshkentda ertangi kun", () => {
    expect(todayLabel(new Date("2026-12-05T12:00:00Z"))).toBe("5-dekabr, shanba");
    expect(todayLabel(new Date("2026-12-05T20:00:00Z"))).toBe("6-dekabr, yakshanba");
  });
});
