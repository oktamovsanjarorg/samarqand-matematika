import type { AdminStudentRow } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { byWho, countWho, parseWho } from "./students-who";

const row = (id: string, role: AdminStudentRow["role"]) => ({ id, role }) as AdminStudentRow;
const rows = [row("s1", "STUDENT"), row("p1", "PARENT"), row("s2", "STUDENT")];

describe("T-387: o'quvchilar / ota-onalar almashtirgichi", () => {
  it("URL qiymati: noma'lum bo'lsa hammasi", () => {
    expect(parseWho("parents")).toBe("parents");
    expect(parseWho("students")).toBe("students");
    expect(parseWho(null)).toBe("all");
    expect(parseWho("xyz")).toBe("all");
  });

  it("faqat tanlangan rol, tartib saqlanadi", () => {
    expect(byWho(rows, "all").map((r) => r.id)).toEqual(["s1", "p1", "s2"]);
    expect(byWho(rows, "students").map((r) => r.id)).toEqual(["s1", "s2"]);
    expect(byWho(rows, "parents").map((r) => r.id)).toEqual(["p1"]);
  });

  it("sanoq", () => {
    expect(countWho(rows)).toEqual({ students: 2, parents: 1 });
    // BR-S12: tasdiqlanmagan begona na o'quvchi, na ota-ona
    expect(countWho([...rows, row("g1", "GUEST")])).toEqual({ students: 2, parents: 1 });
  });
});
