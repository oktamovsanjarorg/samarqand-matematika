import { describe, expect, it } from "vitest";
import { mockParentReport, offlineParentReport, weeklyParentReport } from "../src/notify/messages";
import { plainDay } from "../src/notify/plain-date";

describe("ota-onaga xabarlar oddiy tilda", () => {
  it("sana: kun nomi va oy so'z bilan; tanilmasa o'zgarishsiz", () => {
    expect(plainDay("12.12.2026")).toBe("Shanba, 12-dekabr");
    expect(plainDay("2026-12-07")).toBe("Dushanba, 7-dekabr");
    expect(plainDay("31.02.2026")).toBe("31.02.2026");
    expect(plainDay("bugun")).toBe("bugun");
  });

  it("haftalik test: ball va o'rin jumla bilan; topshirmagan", () => {
    expect(weeklyParentReport("Ali", "3-hafta", { score: 18, total: 25, place: 3, participants: 40 })).toBe(
      "📘 <b>Ali</b> haftalik testda (3-hafta) <b>25 balldan 18 ball</b> oldi. 40 kishi ichida 3-oʻrinda.",
    );
    expect(weeklyParentReport("Ali", "3-hafta", null)).toBe(
      "📘 <b>Ali</b> haftalik testni (3-hafta) topshirmadi, shuning uchun 0 ball.",
    );
  });

  it("mock va offline test", () => {
    expect(mockParentReport("Ali", "Dekabr", { scaled: 52, scaleMax: 75, grade: "B", approx: true })).toBe(
      "🎓 <b>Ali</b> sinov imtihonida (Dekabr) <b>75 balldan 52 ball</b> oldi, darajasi <b>B</b>. Bu dastlabki natija.",
    );
    const offline = { score: 35, scaleMax: 55, grade: null, place: 4, participants: 52 };
    const date = new Date("2026-12-17T00:00:00Z");
    expect(offlineParentReport("Ali", "Algebra", offline, { date, previous: null })).toBe(
      "<b>Algebra: 35/55</b>\n<b>Ali</b> 52 kishidan 4-oʻrinni oldi.",
    );
    const previous = { date: new Date("2026-11-20T00:00:00Z"), score: 17, scaleMax: 30, place: 12 };
    expect(offlineParentReport("Ali", "Algebra", offline, { date, previous })).toContain(
      "\nNoyabrda 17/30, 12-oʻrin edi.",
    );
    const sameMonth = { ...previous, date: new Date("2026-12-03T00:00:00Z") };
    expect(offlineParentReport("Ali", "Algebra", offline, { date, previous: sameMonth })).toContain(
      "\nOldingi testda 17/30",
    );
  });
});
