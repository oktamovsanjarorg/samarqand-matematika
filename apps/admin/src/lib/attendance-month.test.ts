import type { AttendanceMonth } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { applyMonthMark } from "./attendance-month";

const month: AttendanceMonth = {
  month: "2026-12",
  dates: ["2026-12-05", "2026-12-08"],
  rows: [
    {
      userId: "a",
      name: "A",
      left: false,
      marks: { "2026-12-05": "PRESENT", "2026-12-08": "ABSENT" },
      counts: { PRESENT: 1, ABSENT: 1, LATE: 0 },
    },
    {
      userId: "b",
      name: "B",
      left: false,
      marks: { "2026-12-05": "LATE" },
      elsewhere: { "2026-12-05": "Eski guruh" },
      counts: { PRESENT: 0, ABSENT: 0, LATE: 1 },
    },
  ],
};

describe("oylik jadvalda katakni tahrirlash", () => {
  it("belgini almashtiradi va jami sonlarni qayta hisoblaydi", () => {
    const r = applyMonthMark(month, "a", "2026-12-08", "LATE").rows[0];
    expect(r?.marks["2026-12-08"]).toBe("LATE");
    expect(r?.counts).toEqual({ PRESENT: 1, ABSENT: 0, LATE: 1 });
  });

  it("bo'sh katakka belgi qo'yadi", () => {
    const r = applyMonthMark(month, "b", "2026-12-08", "PRESENT").rows[1];
    expect(r?.marks).toEqual({ "2026-12-05": "LATE", "2026-12-08": "PRESENT" });
    expect(r?.counts.PRESENT).toBe(1);
  });

  it("null belgini olib tashlaydi", () => {
    const r = applyMonthMark(month, "a", "2026-12-05", null).rows[0];
    expect(r?.marks).toEqual({ "2026-12-08": "ABSENT" });
    expect(r?.counts).toEqual({ PRESENT: 0, ABSENT: 1, LATE: 0 });
  });

  it("boshqa guruhdagi belgi o'zgarmaydi, boshqa o'quvchilar tegilmaydi", () => {
    const next = applyMonthMark(month, "b", "2026-12-05", "ABSENT");
    expect(next.rows[1]).toBe(month.rows[1]);
    expect(next.rows[0]).toBe(month.rows[0]);
  });
});
