import { describe, expect, it } from "vitest";
import { compareText, formatSort, parseSort, sortRows, type SortOption } from "./sort";

type Row = { name: string | null; n: number | null };
const opts: SortOption<Row>[] = [
  { id: "name", label: "Ism", value: (r) => r.name, dir: "asc" },
  { id: "n", label: "Son", value: (r) => r.n, dir: "desc" },
];

describe("sort (T-320)", () => {
  it("matn: apostrof yozilishi va harf katta-kichikligi farq qilmaydi, raqam son bo'yicha", () => {
    expect(compareText("Gʻulomov", "g'ulomov")).toBe(0);
    expect(compareText("O‘rinov", "oʻrinov")).toBe(0);
    expect(compareText("9-guruh", "10-guruh")).toBeLessThan(0);
    expect(compareText("Aziz", "Botir")).toBeLessThan(0);
  });

  it("bo'sh qiymatlar ikkala yo'nalishda ham pastda, tenglar asl tartibida", () => {
    const rows: Row[] = [
      { name: "Botir", n: null },
      { name: null, n: 3 },
      { name: "aziz", n: 5 },
      { name: "Aziz", n: 5 },
    ];
    expect(sortRows(rows, (r) => r.name, "asc").map((r) => r.name)).toEqual(["aziz", "Aziz", "Botir", null]);
    expect(sortRows(rows, (r) => r.name, "desc").map((r) => r.name)).toEqual(["Botir", "aziz", "Aziz", null]);
    expect(sortRows(rows, (r) => r.n, "desc").map((r) => r.n)).toEqual([5, 5, 3, null]);
    expect(sortRows(rows, (r) => r.n, "asc").map((r) => r.n)).toEqual([3, 5, 5, null]);
  });

  it("asl massiv o'zgarmaydi; boolean: true birinchi desc'da", () => {
    const rows = [false, true, false];
    expect(sortRows(rows, (r) => r, "desc")).toEqual([true, false, false]);
    expect(rows).toEqual([false, true, false]);
  });

  it("URL ko'rinishi: id.dir; noma'lum id null, yo'nalishsiz bo'lsa variantning standarti", () => {
    expect(parseSort("n.asc", opts)).toEqual({ option: opts[1], dir: "asc" });
    expect(parseSort("n", opts)).toEqual({ option: opts[1], dir: "desc" });
    expect(parseSort("x.asc", opts)).toBeNull();
    expect(parseSort(null, opts)).toBeNull();
    expect(formatSort("name", "desc")).toBe("name.desc");
  });
});
