import type { ChildPeriod } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import {
  attendancePercent,
  changeOf,
  monthCells,
  periodTitle,
  shortLabel,
  todayKey,
  weekDates,
} from "./growth";

const period = (start: string, averagePercent: number | null, came = 0, absent = 0): ChildPeriod => ({
  start,
  tests: averagePercent === null ? 0 : 1,
  averagePercent,
  attendance: { came, late: 0, absent },
  homework: { done: 0, partial: 0, notDone: 0 },
});

describe("T-350 farzandning o'sishi", () => {
  it("BR-PA02: natijasi yo'q davr tashlab o'tiladi, undan oldingisi bilan taqqoslanadi", () => {
    const list = [period("2026-11-23", 60), period("2026-11-30", null), period("2026-12-07", 72)];
    expect(changeOf(list, 2)).toMatchObject({ was: 60, diff: 12, before: { start: "2026-11-23" } });
    expect(changeOf(list, 1)).toBeNull();
    expect(changeOf(list, 0)).toBeNull();
  });

  it("davr nomlari", () => {
    const week = period("2026-11-30", 1);
    expect(periodTitle(week, "week", false)).toBe("30.11–06.12 haftasi");
    expect(periodTitle(week, "week", true)).toBe("Shu hafta (30.11–06.12)");
    expect(periodTitle(period("2026-12-01", 1), "month", false)).toBe("Dekabr oyi");
    expect(shortLabel(period("2026-06-01", 1), "month")).toBe("Iyun");
    expect(shortLabel(period("2026-07-01", 1), "month")).toBe("Iyul");
    expect(shortLabel(week, "week")).toBe("30.11");
  });

  it("davomat foizi; belgilanmagan bo'lsa null", () => {
    expect(attendancePercent(period("2026-12-07", null, 2, 1))).toBe(67);
    expect(attendancePercent(period("2026-12-07", null))).toBeNull();
  });

  it("kundalik sanalari: oy oxiridan o'tadi, taqvim dushanbadan boshlanadi, kun Toshkent bo'yicha", () => {
    expect(weekDates("2026-11-30").map((d) => d.date.slice(5))).toEqual([
      "11-30",
      "12-01",
      "12-02",
      "12-03",
      "12-04",
      "12-05",
      "12-06",
    ]);
    // 2026-12-01 seshanba: bitta bo'sh katak va 31 kun
    const cells = monthCells("2026-12-01");
    expect([cells.length, cells[0], cells[1], cells.at(-1)]).toEqual([32, null, "2026-12-01", "2026-12-31"]);
    expect(todayKey(new Date("2026-12-09T19:00:00Z"))).toBe("2026-12-10");
  });
});
