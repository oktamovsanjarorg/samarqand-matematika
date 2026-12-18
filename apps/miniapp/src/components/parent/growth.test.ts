import type { ChildPeriod } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { attendancePercent, hasData, shortMonth, todayKey } from "./growth";

const period = (came = 0, absent = 0): ChildPeriod => ({
  start: "2026-12-01",
  tests: 0,
  averagePercent: null,
  attendance: { came, late: 0, absent },
  homework: { done: 0, partial: 0, notDone: 0 },
});

describe("T-350 farzandning o'sishi", () => {
  it("BR-PA02: davomat foizi; belgilanmagan bo'lsa null va davr bo'sh", () => {
    expect(attendancePercent(period(2, 1))).toBe(67);
    expect(attendancePercent(period())).toBeNull();
    expect(hasData(period())).toBe(false);
  });

  it("oy nomi qisqartmasi va Toshkent bo'yicha bugun", () => {
    expect(shortMonth("2026-06-01")).toBe("Iyun");
    expect(shortMonth("2026-07-01")).toBe("Iyul");
    expect(shortMonth("2026-12-01")).toBe("Dek");
    expect(todayKey(new Date("2026-12-09T19:00:00Z"))).toBe("2026-12-10");
  });
});
