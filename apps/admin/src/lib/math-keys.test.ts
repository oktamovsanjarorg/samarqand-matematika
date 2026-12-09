import { describe, expect, it } from "vitest";
import { MATH_KEY_GROUPS, insertTex, insideMath } from "./math-keys";

describe("T-331 matematik klaviatura", () => {
  it("formula tashqarisida $...$ ga o'raladi, kursor qavs ichida", () => {
    const r = insertTex("Hisoblang: ", { start: 11, end: 11 }, "\\frac{#}{}", true);
    expect(r.value).toBe("Hisoblang: $\\frac{}{}$");
    expect(r.value.slice(0, r.caret)).toBe("Hisoblang: $\\frac{");
  });

  it("formula ichida qayta o'ralmaydi", () => {
    const r = insertTex("$x$", { start: 2, end: 2 }, "^{2}#", true);
    expect(r.value).toBe("$x^{2}$");
    expect(r.caret).toBe(6);
  });

  it("belgilangan matn kursor joyiga qo'yiladi", () => {
    const r = insertTex("x+1", { start: 0, end: 3 }, "\\sqrt{#}", false);
    expect(r.value).toBe("\\sqrt{x+1}");
    expect(r.caret).toBe(9);
  });

  it("javob maydonida (wrap=false) $ qo'shilmaydi", () => {
    expect(insertTex("2", { start: 1, end: 1 }, " \\cdot #", false).value).toBe("2 \\cdot ");
  });

  it("$$ blok va \\$ belgisi to'g'ri sanaladi", () => {
    expect(insideMath("$$x", 3)).toBe(true);
    expect(insideMath("$$x$$ y", 7)).toBe(false);
    expect(insideMath("narxi \\$5 va $a", 15)).toBe(true);
    expect(insideMath("narxi \\$5 va ", 13)).toBe(false);
  });

  it("har tugmada izoh va LaTeX bor", () => {
    const keys = MATH_KEY_GROUPS.flatMap((g) => g.keys);
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) {
      expect(key.title).not.toBe("");
      expect(key.tex).not.toContain("\b");
    }
  });
});
