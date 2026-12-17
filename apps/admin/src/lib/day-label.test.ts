import { describe, expect, it } from "vitest";
import { dayLabel, human, shiftDay, shiftMonth } from "./day-label";

describe("R-07: kun tanlagich matni", () => {
  it("bugun, kecha va hafta kuni nomi", () => {
    expect(dayLabel("2026-12-17", "2026-12-17")).toBe("Bugun, 17-dekabr");
    expect(dayLabel("2026-12-16", "2026-12-17")).toBe("Kecha, 16-dekabr");
    expect(dayLabel("2026-12-14", "2026-12-17")).toBe("Dushanba, 14-dekabr");
  });

  it("kun va oy siljishi chegaralardan o'tadi", () => {
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(human("2026-12-07")).toBe("07.12.2026");
  });
});
