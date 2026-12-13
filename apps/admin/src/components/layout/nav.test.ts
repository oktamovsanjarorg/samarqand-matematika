import { STAFF_PERMISSIONS } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { bottomItems, navGroups, sectionLabel } from "./nav";

describe("T-205 orqaga havolasi: sahifaning bo'limi", () => {
  it("menyudagi eng uzun mos yo'l nomi olinadi", () => {
    expect(sectionLabel("/")).toBe("Bosh sahifa");
    expect(sectionLabel("/students")).toBe("Bot foydalanuvchilar");
    expect(sectionLabel("/groups/abc")).toBe("Guruhlar");
    expect(sectionLabel("/ai/chats/x")).toBe("AI yordamchi");
    expect(sectionLabel("/stats")).toBe("Statistika");
    expect(sectionLabel("/attendance")).toBe("Davomat");
  });

  it("menyuda yo'q yo'l: umumiy \"Orqaga\"", () => {
    expect(sectionLabel("/yoq-sahifa")).toBe("Orqaga");
  });
});

describe("T-209, T-368 menyu tartibi va pastki panel", () => {
  const labels = (items: { label: string }[]) => items.map((i) => i.label);

  it("T-368: guruhlar ona tili loyihasidagidek: Bosh sahifa, har kungi ish, tahlil, boshqaruv, Boshqa", () => {
    const groups = navGroups("TEACHER", STAFF_PERMISSIONS);
    expect(groups.map((g) => [g.title, labels(g.items)])).toEqual([
      [null, ["Bosh sahifa"]],
      [
        "Har kunlik ish",
        ["Bot foydalanuvchilar", "Xabarlar", "Davomat", "Toʻlovlar", "Testlar", "Offline testlar"],
      ],
      ["Tahlil", ["Statistika", "AI yordamchi"]],
      ["Boshqaruv", ["Guruhlar", "Axlat qutisi"]],
      ["Boshqa", ["Eʼlon yuborish", "Ota-onalar", "Sozlamalar"]],
    ]);
    expect(groups.at(-1)?.collapsible).toBe(true);
  });

  it("T-368: pastki panelda to'rt ish, AI yordamchi yo'q", () => {
    const items = bottomItems(navGroups("TEACHER", STAFF_PERMISSIONS));
    expect(labels(items)).toEqual(["Bosh sahifa", "Oʻquvchilar", "Davomat", "Toʻlovlar"]);
  });

  it("yordamchida huquqi yo'q bo'lim, e'lon va sozlamalar ko'rinmaydi", () => {
    const groups = navGroups("ASSISTANT", ["STUDENTS"]);
    expect(labels(bottomItems(groups))).toEqual(["Bosh sahifa", "Oʻquvchilar"]);
    expect(labels(groups.flatMap((g) => g.items))).not.toContain("Sozlamalar");
    expect(labels(groups.flatMap((g) => g.items))).not.toContain("Eʼlon yuborish");
  });
});

describe("T-213 yashirilgan bo'limlar", () => {
  const all = navGroups("TEACHER", STAFF_PERMISSIONS).flatMap((g) => g.items);

  it("ustoz menyusida ham Kontent, Haftalik, Mock va Jurnal yo'q", () => {
    const labels = all.map((i) => i.label);
    for (const hidden of ["Kontent", "Haftalik", "Mock", "Jurnal"]) expect(labels).not.toContain(hidden);
    expect(all.map((i) => i.to)).not.toContain("/audit");
  });

  it('yashirilgan sahifadan orqaga: umumiy "Orqaga"', () => {
    expect(sectionLabel("/weekly/abc")).toBe("Orqaga");
    expect(sectionLabel("/content/lessons/x")).toBe("Orqaga");
  });
});
