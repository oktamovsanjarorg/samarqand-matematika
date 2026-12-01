import { describe, expect, it } from "vitest";
import { sectionLabel } from "./nav";

describe("T-205 orqaga havolasi: sahifaning bo'limi", () => {
  it("menyudagi eng uzun mos yo'l nomi olinadi", () => {
    expect(sectionLabel("/")).toBe("Bosh sahifa");
    expect(sectionLabel("/students")).toBe("Oʻquvchilar");
    expect(sectionLabel("/groups/abc")).toBe("Guruhlar");
    expect(sectionLabel("/ai/chats/x")).toBe("AI yordamchi");
    expect(sectionLabel("/stats")).toBe("Statistika");
  });

  it("menyuda yo'q yo'l: umumiy \"Orqaga\"", () => {
    expect(sectionLabel("/yoq-sahifa")).toBe("Orqaga");
  });
});
