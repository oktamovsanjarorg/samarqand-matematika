import { describe, expect, it } from "vitest";
import { starters } from "./prompts";

describe("AI yordamchi takliflari (T-354)", () => {
  it("BR-R01: kuchsiz mavzu bo'lsa takliflar undan, bo'lmasa umumiy", () => {
    expect(starters([]).map((s) => s.text)).toEqual(["Foizga doir mashq ber", "Diskriminant nima?"]);
    expect(starters(["Kasrlar", "Foizlar"]).map((s) => s.text)).toEqual([
      "Kasrlar: mashq ber",
      "Kasrlar: mavzuni tushuntir",
    ]);
  });
});
