import type { AdminQuickResultRow, QuickItemStat } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { expectedText, sortItems, sortRows } from "./quick-results";

const row = (name: string, rank: number | null, groupName: string | null, submittedAt: string | null) =>
  ({ attemptId: name, name, rank, groupName, submittedAt }) as AdminQuickResultRow;

const rows = [
  row("Vali", 1, "B", "2026-12-17T10:05:00Z"),
  row("Ali", 2, "A", "2026-12-17T10:01:00Z"),
  row("Sobir", null, "A", null),
  row("Guli", 3, null, "2026-12-17T10:03:00Z"),
];
const names = (r: AdminQuickResultRow[]) => r.map((x) => x.name);

describe("T-340: natijalarni saralash", () => {
  it("ball bo'yicha o'rin, jarayondagi oxirida", () => {
    expect(names(sortRows(rows, "score"))).toEqual(["Vali", "Ali", "Guli", "Sobir"]);
  });
  it("ism, guruh (ichida o'rin), topshirish vaqti", () => {
    expect(names(sortRows(rows, "name"))).toEqual(["Ali", "Guli", "Sobir", "Vali"]);
    expect(names(sortRows(rows, "group"))).toEqual(["Ali", "Sobir", "Vali", "Guli"]);
    expect(names(sortRows(rows, "time"))).toEqual(["Ali", "Guli", "Vali", "Sobir"]);
  });
  it("asl ro'yxat o'zgarmaydi", () => {
    sortRows(rows, "name");
    expect(rows[0]?.name).toBe("Vali");
  });
});

describe("T-340: statistika", () => {
  const item = (q: number, correctPct: number) => ({ q, correctPct }) as QuickItemStat;
  it("eng qiyinidan, teng bo'lsa savol tartibida", () => {
    const items = [item(1, 80), item(2, 20), item(3, 20)];
    expect(sortItems(items, "hard").map((x) => x.q)).toEqual([2, 3, 1]);
    expect(sortItems(items, "q").map((x) => x.q)).toEqual([1, 2, 3]);
  });
  it("kalit matni", () => {
    expect(expectedText({ t: "choice", v: ["a", "c"] })).toBe("A/C");
    expect(expectedText({ t: "void" })).toBe("bekor");
    expect(expectedText({ t: "numeric", v: "3/4" })).toBe("3/4");
    expect(expectedText(null)).toBe("—");
  });
});
