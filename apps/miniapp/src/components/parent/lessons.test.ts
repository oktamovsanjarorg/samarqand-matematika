import type { ChildDayMark } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { homeworkText, monthFacts, recentLessons } from "./lessons";

const mark = (date: string, homework: ChildDayMark["homework"] = null): ChildDayMark => ({
  date,
  status: "PRESENT",
  homework,
  note: null,
});

describe("BR-PA02: ota-ona darslar roʻyxati (T-352)", () => {
  it("oxirgi 30 kun, yangisi birinchi", () => {
    const days = [mark("2026-11-09"), mark("2026-11-10"), mark("2026-12-10")];
    expect(recentLessons(days, "2026-12-10").map((d) => d.date)).toEqual(["2026-12-10", "2026-11-10"]);
  });

  it("belgilanmagan vazifa «qilmagan» deb sanalmaydi", () => {
    expect(homeworkText([mark("2026-12-01")])).toBe("Uy vazifasi hali belgilanmagan");
    expect(
      homeworkText([mark("2026-12-01"), mark("2026-12-03", "DONE"), mark("2026-12-05", "NOT_DONE")]),
    ).toBe("Uy vazifasi: 2 tadan 1 tasini bajargan");
  });

  it("oy yakunida vazifa qilinmagan va kelmagan kunlar sanasi bilan", () => {
    const days: ChildDayMark[] = [
      mark("2026-12-01", "DONE"),
      mark("2026-12-03", "NOT_DONE"),
      { ...mark("2026-12-05"), status: "ABSENT" },
      mark("2026-12-08", "NOT_DONE"),
    ];
    const facts = monthFacts(
      {
        start: "2026-12-01",
        tests: 0,
        averagePercent: null,
        attendance: { came: 3, late: 0, absent: 1 },
        homework: { done: 1, partial: 0, notDone: 2 },
      },
      days,
    );
    const fact = (label: string) => facts.find((f) => f.label === label);
    expect(fact("Vazifa bajarilgan")?.value).toBe("3 tadan 1 ta");
    expect(fact("Vazifa bajarilmagan")).toMatchObject({ value: "2 marta", dates: "03.12, 08.12" });
    expect(fact("Kelmadi")).toMatchObject({ value: "1 marta", dates: "05.12" });
    expect(fact("Vazifa chala")).toBeUndefined();
  });
});
