import { STAFF_PERMISSIONS } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { bottomItems, navGroups, sectionLabel } from "./nav";

describe("T-205 orqaga havolasi: sahifaning bo'limi", () => {
  it("menyudagi eng uzun mos yo'l nomi olinadi", () => {
    expect(sectionLabel("/")).toBe("Bosh sahifa");
    expect(sectionLabel("/students")).toBe("Oʻquvchilar");
    expect(sectionLabel("/groups/abc")).toBe("Guruhlar");
    expect(sectionLabel("/ai/chats/x")).toBe("AI yordamchi");
    expect(sectionLabel("/stats")).toBe("Statistika");
    expect(sectionLabel("/attendance")).toBe("Davomat");
  });

  it("menyuda yo'q yo'l: umumiy \"Orqaga\"", () => {
    expect(sectionLabel("/yoq-sahifa")).toBe("Orqaga");
  });
});

describe("T-209 menyu tartibi va pastki panel", () => {
  const labels = (items: { label: string }[]) => items.map((i) => i.label);

  it("menyu boshida: Bosh sahifa, O'quvchilar, Davomat, To'lovlar, AI yordamchi", () => {
    const first = navGroups("TEACHER", STAFF_PERMISSIONS)[0]?.items ?? [];
    expect(labels(first)).toEqual(["Bosh sahifa", "Oʻquvchilar", "Davomat", "Toʻlovlar", "AI yordamchi"]);
  });

  it("pastki panelda ham shu beshtasi, shu tartibda", () => {
    const items = bottomItems(navGroups("TEACHER", STAFF_PERMISSIONS));
    expect(labels(items)).toEqual(["Bosh sahifa", "Oʻquvchilar", "Davomat", "Toʻlovlar", "AI yordamchi"]);
  });

  it("yordamchida huquqi yo'q bo'lim pastki panelda ham ko'rinmaydi", () => {
    const items = bottomItems(navGroups("ASSISTANT", ["STUDENTS"]));
    expect(labels(items)).toEqual(["Bosh sahifa", "Oʻquvchilar", "AI yordamchi"]);
  });
});
