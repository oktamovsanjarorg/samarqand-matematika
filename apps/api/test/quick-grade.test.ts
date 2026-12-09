import type { QuickKey, QuickSection } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { gradeOne, gradeQuick, normalizeText } from "../src/quick/quick-grade";

describe("T-333 baholash (BR-QT02, BR-QT04)", () => {
  it("variant: kirill va katta harf, bahsli savol", () => {
    expect(gradeOne({ t: "choice", v: ["b"] }, "Б")).toBe("correct");
    expect(gradeOne({ t: "choice", v: ["a", "c"] }, "c")).toBe("correct");
    expect(gradeOne({ t: "choice", v: ["a"] }, "d")).toBe("wrong");
    expect(gradeOne({ t: "choice", v: ["a"] }, " ")).toBe("blank");
  });

  it("son: kasr, vergul va xatolik chegarasi (BR-M04)", () => {
    expect(gradeOne({ t: "numeric", v: "3/4" }, "0,75")).toBe("correct");
    expect(gradeOne({ t: "numeric", v: "\\frac{3}{4}" }, "0.75")).toBe("correct");
    expect(gradeOne({ t: "numeric", v: "3.14", tol: "0,01" }, "3,15")).toBe("correct");
    expect(gradeOne({ t: "numeric", v: "3.14", tol: "0,01" }, "3,2")).toBe("wrong");
  });

  it("ifoda: teng shakllar", () => {
    expect(gradeOne({ t: "expression", v: "2(x+1)" }, "2x+2")).toBe("correct");
    expect(gradeOne({ t: "expression", v: "x^2-1" }, "(x-1)(x+2)")).toBe("wrong");
  });

  it("so'z: apostrof va tinish farq qilmaydi", () => {
    expect(normalizeText(" Boʻsh  toʻplam. ")).toBe("bo'sh to'plam");
    expect(gradeOne({ t: "text", v: ["bo'sh to'plam", "∅"] }, "Bo‘sh to‘plam")).toBe("correct");
  });

  it("bekor qilingan savol hammaga ball, bo'sh qoldirganga ham", () => {
    expect(gradeOne({ t: "void" }, null)).toBe("void");
  });

  it("aralash test: 1-3 variant (1 ball), 4-5 son (2 ball)", () => {
    const sections: QuickSection[] = [
      { title: "Test", from: 1, to: 3, type: "choice", options: 4, points: 1 },
      { title: "Hisob", from: 4, to: 5, type: "numeric", options: 4, points: 2 },
    ];
    const key: QuickKey = [
      { t: "choice", v: ["a"] },
      { t: "void" },
      { t: "choice", v: ["c"] },
      { t: "numeric", v: "12" },
      { t: "numeric", v: "1/2" },
    ];
    const g = gradeQuick(sections, key, { "1": "a", "3": "d", "4": "12", "5": "" });
    expect(g.states).toEqual(["correct", "void", "wrong", "correct", "blank"]);
    expect(g).toMatchObject({ correct: 2, wrong: 1, blank: 1, score: 4, maxScore: 7, percent: 57 });
    expect(g.sections).toEqual([
      { title: "Test", correct: 1, total: 3, score: 2, max: 3 },
      { title: "Hisob", correct: 1, total: 2, score: 2, max: 4 },
    ]);
  });

  it("bir xil kirish — bir xil natija", () => {
    const s: QuickSection[] = [{ title: "", from: 1, to: 1, type: "expression", options: 4, points: 1 }];
    const k: QuickKey = [{ t: "expression", v: "x^2" }];
    expect(gradeQuick(s, k, { "1": "x*x" })).toEqual(gradeQuick(s, k, { "1": "x*x" }));
  });
});
