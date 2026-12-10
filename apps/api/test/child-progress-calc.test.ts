import type { ChildResultRow } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { monthsBetween, monthStarts, periodsOf } from "../src/parents/child-progress-calc";

const result = (date: string, percent: number | null, missed = false): ChildResultRow => ({
  key: `topic-${date}-${percent}`,
  kind: "topic",
  title: "Kasrlar",
  date,
  score: percent ?? 0,
  max: 100,
  percent,
  missed,
});

describe("Farzandning o'sishi hisobi (T-350)", () => {
  it("BR-PA02: oylar eskidan yangiga, yil chegarasidan o'tadi", () => {
    expect(monthStarts("2026-02-28", 4)).toEqual(["2025-11-01", "2025-12-01", "2026-01-01", "2026-02-01"]);
  });

  it("BR-PA02: butun davr oylari soni, ikkala oy ham kiradi", () => {
    expect(monthsBetween("2026-12-01", "2026-12-31")).toBe(1);
    expect(monthsBetween("2025-11-30", "2026-01-01")).toBe(3);
  });

  it("BR-PA02: natija o'z davriga tushadi; topshirilmagan test o'rtachani tushirmaydi va testlar soniga kirmaydi", () => {
    const [a, b, c] = periodsOf(
      ["2026-11-23", "2026-11-30", "2026-12-07"],
      [
        result("2026-11-29", 40),
        result("2026-11-30", 60),
        result("2026-12-06", 81),
        result("2026-12-06", null, true),
      ],
      [],
    );
    expect(a).toMatchObject({ tests: 1, averagePercent: 40 });
    expect(b).toMatchObject({ tests: 2, averagePercent: 71 });
    expect(c).toMatchObject({ tests: 0, averagePercent: null });
  });

  it("BR-PA02: kechikkan ham keldi; uy vazifasi holatlari alohida", () => {
    const [w] = periodsOf(
      ["2026-12-07"],
      [],
      [
        { date: "2026-12-06", status: "ABSENT", homework: null },
        { date: "2026-12-07", status: "PRESENT", homework: "DONE" },
        { date: "2026-12-08", status: "LATE", homework: "PARTIAL" },
        { date: "2026-12-09", status: "ABSENT", homework: null },
      ],
    );
    expect(w?.attendance).toEqual({ came: 2, late: 1, absent: 1 });
    expect(w?.homework).toEqual({ done: 1, partial: 1, notDone: 0 });
  });
});
