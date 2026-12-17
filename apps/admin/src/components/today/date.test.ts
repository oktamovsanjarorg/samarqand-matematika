import { describe, expect, it } from "vitest";
import { monthName, todayLabel } from "./date";

describe("todayLabel (T-274, R-06)", () => {
  it("Toshkent vaqti bo'yicha: UTC 20:00 da Toshkentda ertangi kun", () => {
    expect(todayLabel(new Date("2026-12-05T12:00:00Z"))).toBe("Shanba, 5-dekabr");
    expect(todayLabel(new Date("2026-12-05T20:00:00Z"))).toBe("Yakshanba, 6-dekabr");
  });

  it("oy nomi bosh harf bilan", () => {
    expect(monthName("2026-12")).toBe("Dekabr");
    expect(monthName("2027-01")).toBe("Yanvar");
  });
});
