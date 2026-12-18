import { describe, expect, it } from "vitest";
import { dayMonth, daysUntil, untilText } from "../src/notify/when";

describe("bot xabaridagi sana (R-12)", () => {
  // Toshkent 17-dekabr 23:00 = 18:00 UTC
  const now = new Date("2026-12-17T18:00:00Z");

  it("kun farqi Toshkent kalendari bo'yicha", () => {
    expect(daysUntil(new Date("2026-12-17T18:30:00Z"), now)).toBe(0);
    expect(daysUntil(new Date("2026-12-17T19:30:00Z"), now)).toBe(1);
    expect(dayMonth(new Date("2026-12-19T20:00:00Z"))).toBe("20-dekabr");
  });

  it("qachongacha: bugun, ertaga yoki sana", () => {
    expect(untilText(new Date("2026-12-17T18:59:00Z"), now)).toBe("Bugun 23:59");
    expect(untilText(new Date("2026-12-18T15:00:00Z"), now)).toBe("Ertaga 20:00");
    expect(untilText(new Date("2026-12-20T15:00:00Z"), now)).toBe("20-dekabr 20:00");
  });
});
