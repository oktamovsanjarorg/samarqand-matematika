import { describe, expect, it } from "vitest";
import { growthText, monthly } from "./growth";
import type { ResultItem } from "./results";

const item = (at: string, percent: number | null): ResultItem => ({
  key: at,
  to: "/",
  title: "t",
  kind: "k",
  score: "1",
  percent,
  at,
});

describe("oylik o'sish (R-04)", () => {
  it("oyning o'rtachasi, Toshkent vaqti bo'yicha; foizsizlari kirmaydi", () => {
    const months = monthly([
      item("2026-11-30T20:00:00Z", 80),
      item("2026-12-05", 60),
      item("2026-11-10", 58),
      item("2026-12-06", null),
    ]);
    expect(months).toEqual([
      { month: "2026-11", percent: 58 },
      { month: "2026-12", percent: 70 },
    ]);
    expect(growthText(months)).toEqual({
      text: "Dekabrda oʻrtacha natijangiz noyabrdan ",
      diff: "12% yuqori",
    });
  });

  it("bitta oy bo'lsa taqqoslanmaydi; faqat oxirgi 4 oy", () => {
    expect(growthText(monthly([item("2026-12-01", 67)])).text).toBe("Dekabrda oʻrtacha natijangiz 67%.");
    expect(
      monthly([8, 9, 10, 11, 12].map((m) => item(`2026-${String(m).padStart(2, "0")}-01`, 50))),
    ).toHaveLength(4);
  });
});
