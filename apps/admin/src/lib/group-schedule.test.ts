import { parseSchedule } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { buildSchedule, lessonToday, nextLesson, scheduleParts, scheduleText } from "./group-schedule";

describe("R-07: guruh jadvali kunlar tanlovidan", () => {
  it("tanlovdan matn yasaladi va parser uni aynan tushunadi", () => {
    const s = buildSchedule([6, 2, 4], "16:00");
    expect(s).toBe("Seshanba, Payshanba, Shanba 16:00");
    expect(parseSchedule(s)).toEqual({ days: [2, 4, 6], minutes: 960 });
    expect(buildSchedule([0, 1], "")).toBe("Dushanba, Yakshanba");
    expect(parseSchedule(buildSchedule([0, 1], ""))).toEqual({ days: [0, 1], minutes: null });
    expect(buildSchedule([], "16:00")).toBeNull();
  });

  it("eski erkin matndan forma qiymatlari", () => {
    expect(scheduleParts("Du/Chor/Ju 14:00")).toEqual({ days: [1, 3, 5], time: "14:00" });
    expect(scheduleParts("ertalab")).toEqual({ days: [], time: "" });
    expect(scheduleParts(null)).toEqual({ days: [], time: "" });
  });

  it("sarlavha matni: tushunilmasa yozilganicha", () => {
    expect(scheduleText("Du/Chor/Ju 14:00")).toBe("Dushanba, chorshanba, juma 14:00");
    expect(scheduleText("ertalab")).toBe("ertalab");
    expect(scheduleText(null)).toBe("Jadval yozilmagan");
  });

  it("keyingi dars: bugun, ertaga yoki kun nomi", () => {
    // 4 = payshanba
    expect(nextLesson("Se/Pa/Sh 16:00", 4)).toBe("bugun 16:00");
    expect(nextLesson("Se/Pa/Sh 16:00", 3)).toBe("ertaga 16:00");
    expect(nextLesson("Dushanba", 4)).toBe("dushanba");
    expect(nextLesson("ertalab", 4)).toBeNull();
    expect(lessonToday("Se/Pa/Sh", 4)).toBe(true);
    expect(lessonToday("Se/Pa/Sh", 5)).toBe(false);
    expect(lessonToday(null, 5)).toBe(false);
  });
});
