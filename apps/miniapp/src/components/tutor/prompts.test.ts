import { describe, expect, it } from "vitest";
import { starters } from "./prompts";

describe("AI yordamchi takliflari (T-354)", () => {
  it("BR-R01: kuchsiz mavzular bo'lsa shular (ko'pi bilan ikkitasi), bo'lmasa umumiy savollar", () => {
    expect(starters([])).toHaveLength(3);
    expect(starters(["Kasrlar", "Foizlar", "Logarifm"])).toEqual([
      "Kasrlar: mavzuni tushuntir",
      "Kasrlar: mashq ber",
      "Foizlar: mavzuni tushuntir",
      "Foizlar: mashq ber",
    ]);
  });
});
