import { STAFF_PERMISSIONS } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { activeTab, bottomItems, isActive, moreGroups, navGroups, ownerPath, sectionLabel } from "./nav";

const labels = (items: { label: string }[]) => items.map((i) => i.label);
const teacher = () => navGroups("TEACHER", STAFF_PERMISSIONS);

describe("T-205 orqaga havolasi: sahifaning bo'limi", () => {
  it("menyudagi eng uzun mos yo'l nomi olinadi", () => {
    expect(sectionLabel("/")).toBe("Bugun");
    expect(sectionLabel("/students")).toBe("Bot foydalanuvchilar");
    expect(sectionLabel("/groups/abc")).toBe("Guruhlar");
    expect(sectionLabel("/ai/chats/x")).toBe("AI yordamchi");
    expect(sectionLabel("/stats")).toBe("Statistika");
    // R-06: menyuda yo'q, lekin o'z nomi bor
    expect(sectionLabel("/attendance")).toBe("Davomat");
    expect(sectionLabel("/more")).toBe("Yana");
  });

  it("menyuda yo'q yo'l: umumiy \"Orqaga\"", () => {
    expect(sectionLabel("/yoq-sahifa")).toBe("Orqaga");
  });
});

describe("R-06 menyu: yon menyu, pastki 5 tab va Yana", () => {
  it("yon menyu panel-02 tartibida: har kungi ish, tahlil, boshqaruv; Davomat alohida bo'lim emas", () => {
    expect(teacher().map((g) => labels(g.items))).toEqual([
      ["Bugun", "Guruhlar", "Bot foydalanuvchilar", "Toʻlovlar", "Xabarlar", "Testlar", "Offline testlar"],
      ["Statistika", "Eʼlon yuborish", "AI yordamchi"],
      ["Ota-onalar", "Sozlamalar", "Axlat qutisi"],
    ]);
    expect(labels(teacher().flatMap((g) => g.items))).not.toContain("Davomat");
  });

  it("pastki panel: Bugun, Guruhlar, O'quvchilar, To'lovlar, Yana", () => {
    expect(labels(bottomItems(teacher()))).toEqual(["Bugun", "Guruhlar", "Oʻquvchilar", "Toʻlovlar", "Yana"]);
  });

  it("Yana: pastki paneldagi tablar takrorlanmaydi", () => {
    expect(moreGroups(teacher()).map((g) => labels(g.items))).toEqual([
      ["Xabarlar", "Testlar", "Offline testlar"],
      ["Statistika", "Eʼlon yuborish", "AI yordamchi"],
      ["Ota-onalar", "Sozlamalar", "Axlat qutisi"],
    ]);
  });

  it("yordamchida huquqi yo'q tab, e'lon va sozlamalar ko'rinmaydi; Yana doim bor", () => {
    const groups = navGroups("ASSISTANT", ["STUDENTS"]);
    expect(labels(bottomItems(groups))).toEqual(["Bugun", "Oʻquvchilar", "Yana"]);
    expect(labels(groups.flatMap((g) => g.items))).not.toContain("Sozlamalar");
    expect(labels(groups.flatMap((g) => g.items))).not.toContain("Eʼlon yuborish");
  });
});

describe("R-06 eski manzillar: qaysi bo'lim yonadi", () => {
  const tabs = bottomItems(navGroups("TEACHER", STAFF_PERMISSIONS));

  it("Davomat Guruhlar ichida, Ota-onalar O'quvchilar tabida, qolgani Yana ostida", () => {
    expect(activeTab(tabs, "/")).toBe("/");
    expect(activeTab(tabs, "/attendance")).toBe("/groups");
    expect(activeTab(tabs, "/groups/x")).toBe("/groups");
    expect(activeTab(tabs, "/students/x")).toBe("/students");
    expect(activeTab(tabs, "/parents")).toBe("/students");
    expect(activeTab(tabs, "/payments")).toBe("/payments");
    for (const p of ["/messages/u1", "/weekly/w/review", "/offline", "/settings", "/more", "/ai/chats"])
      expect(activeTab(tabs, p), p).toBe("/more");
  });

  it("yon menyuda: davomat sahifasida Guruhlar, haftalik va mockda Testlar yonadi", () => {
    expect(ownerPath("/attendance")).toBe("/groups");
    expect(isActive("/groups", "/attendance")).toBe(true);
    expect(isActive("/tests", "/weekly/abc")).toBe(true);
    expect(isActive("/", "/groups")).toBe(false);
  });

  it("guruh huquqi yo'q yordamchida guruh sahifasi Yana ostida", () => {
    const own = bottomItems(navGroups("ASSISTANT", ["STUDENTS"]));
    expect(activeTab(own, "/groups")).toBe("/more");
  });
});

describe("T-213 yashirilgan bo'limlar", () => {
  const all = teacher().flatMap((g) => g.items);

  it("ustoz menyusida ham Kontent, Haftalik, Mock va Jurnal yo'q", () => {
    const names = all.map((i) => i.label);
    for (const hidden of ["Kontent", "Haftalik", "Mock", "Jurnal"]) expect(names).not.toContain(hidden);
    expect(all.map((i) => i.to)).not.toContain("/audit");
  });

  it('yashirilgan sahifadan orqaga: umumiy "Orqaga"', () => {
    expect(sectionLabel("/weekly/abc")).toBe("Orqaga");
    expect(sectionLabel("/content/lessons/x")).toBe("Orqaga");
  });
});
