import { describe, expect, it } from "vitest";
import { incomeByMonth, payersOf, shiftMonth, tashkentMonth } from "../src/stats/payment-stats-calc";

describe("T-211: to'lov statistikasi hisobi", () => {
  it("oy surish yil chegarasidan o'tadi", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-03", -5)).toBe("2025-10");
    expect(shiftMonth("2025-12", 1)).toBe("2026-01");
  });

  it("oy Toshkent vaqtida: 31-may 19:30 UTC iyunga tushadi", () => {
    expect(tashkentMonth(new Date("2026-05-31T19:30:00Z"))).toBe("2026-06");
    expect(tashkentMonth(new Date("2026-05-31T18:59:00Z"))).toBe("2026-05");
  });

  it("oxirgi 3 oy: bo'sh oy 0, oraliqdan tashqarisi va sanasizi kirmaydi", () => {
    const rows = [
      { amountUzs: 100, reviewedAt: new Date("2026-03-10T10:00:00Z") },
      { amountUzs: 50, reviewedAt: new Date("2026-03-31T19:30:00Z") },
      { amountUzs: 70, reviewedAt: new Date("2026-01-10T10:00:00Z") },
      { amountUzs: 999, reviewedAt: new Date("2025-12-10T10:00:00Z") },
      { amountUzs: 999, reviewedAt: null },
    ];
    expect(incomeByMonth("2026-03", 3, rows)).toEqual([
      { month: "2026-01", sumUzs: 70, count: 1 },
      { month: "2026-02", sumUzs: 0, count: 0 },
      { month: "2026-03", sumUzs: 100, count: 1 },
    ]);
  });

  it("birinchi marta va uzaytirgan: o'quvchi bir marta sanaladi", () => {
    expect(payersOf(["a", "a", "b", "c"], new Set(["b", "x"]))).toEqual({ first: 2, renewed: 1 });
    expect(payersOf([], new Set())).toEqual({ first: 0, renewed: 0 });
  });
});
