import type { ChildDayMark, ChildResultRow, ChildSummary } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { uzDateWeekday } from "../../lib/time";
import { uzDay } from "../../lib/today";
import { lessonSentence, monthLessons, recentLessons, totalFacts } from "./lessons";
import { lastSub, resultSub, scoreText } from "./results";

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

  it("shu oy: kechikkan ham keldi, belgilanmagan vazifa sanalmaydi", () => {
    const days: ChildDayMark[] = [
      mark("2026-11-30", "DONE"),
      mark("2026-12-03", "DONE"),
      { ...mark("2026-12-01"), status: "LATE" },
      { ...mark("2026-12-05"), status: "ABSENT" },
    ];
    const m = monthLessons(days, "2026-12-10");
    expect(m).toMatchObject({ came: 2, late: 1, homeworkMarked: 1, homeworkDone: 1 });
    expect(m.rows.map((d) => d.date)).toEqual(["2026-12-01", "2026-12-03", "2026-12-05"]);
  });

  it("BR-PA01: bugungi dars bitta gapda", () => {
    expect(lessonSentence(mark("2026-12-01", "PARTIAL"))).toBe("Darsga keldi, vazifa chala");
    expect(lessonSentence(mark("2026-12-01"))).toBe("Darsga keldi");
    expect(lessonSentence({ status: "ABSENT", homework: "NOT_DONE" })).toBe("Darsga kelmadi");
  });

  it("butun davr yakuni: chala vazifa bo'lmasa qatori chiqmaydi", () => {
    const facts = totalFacts({
      start: "2026-12-01",
      tests: 0,
      averagePercent: null,
      attendance: { came: 3, late: 1, absent: 1 },
      homework: { done: 1, partial: 0, notDone: 2 },
    });
    const value = (label: string) => facts.find((f) => f.label === label)?.value;
    expect(value("Keldi")).toBe("2 marta");
    expect(value("Vazifa bajarilgan")).toBe("3 tadan 1 ta");
    expect(value("Vazifa chala")).toBeUndefined();
  });

  it("o'zbekcha sana", () => {
    expect(uzDay("2026-12-08")).toBe("8-dekabr");
    expect(uzDateWeekday("2026-12-17")).toBe("17-dekabr, payshanba");
  });
});

describe("T-350 ota-ona natijalar ro'yxati", () => {
  const row = (id: string, date: string): ChildResultRow => ({
    key: `offline-${id}`,
    kind: "offline",
    title: id,
    date,
    score: 21.5,
    max: 30,
    percent: 72,
    missed: false,
  });
  const s = {
    offline: [
      { id: "b", place: 8, participants: 24 },
      { id: "a", place: 12, participants: 20 },
    ],
    weekly: [],
    mocks: [],
  } as unknown as ChildSummary;

  it("BR-W10: o'rin shu turdagi oldingi test bilan yoziladi", () => {
    const rows = [row("b", "2026-12-14"), row("a", "2026-11-23")];
    expect(lastSub(rows, s)).toBe("24 kishidan 8-oʻrin, oldingisida 12-oʻrin");
    expect(resultSub(rows[1]!, s)).toBe("23-noyabr, 12-oʻrin");
    expect(scoreText(rows[0]!)).toBe("21,5/30");
    expect(resultSub({ ...rows[0]!, missed: true }, s)).toBe("Topshirmagan");
  });
});
