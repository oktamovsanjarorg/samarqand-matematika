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
      "🎓 <b>Ali</b> sinov imtihonida (Dekabr) <b>75 balldan 52 ball</b> oldi, darajasi <b>B</b>. Bu taxminiy natija.",
    );
    expect(
      offlineParentReport("Ali", "Algebra", {
        score: 35,
        scaleMax: 55,
        grade: null,
        place: 4,
        participants: 52,
      }),
    ).toBe("📝 <b>Ali</b> «Algebra» testida <b>55 balldan 35 ball</b> oldi. 52 kishi ichida 4-oʻrinda.");
  });
});
