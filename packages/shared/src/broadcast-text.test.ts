import { describe, expect, it } from "vitest";
import { textHtml, textParts } from "./broadcast-text";

describe("T-362 e'lon matni", () => {
  it("qalin, kursiv va ism; foydalanuvchi matni va ismi teg bo'lmaydi", () => {
    expect(textHtml("Salom, {ism}! **Ertaga** dars __yoʻq__", "A <b> **x**")).toBe(
      "Salom, A &lt;b&gt; **x**! <b>Ertaga</b> dars <i>yoʻq</i>",
    );
    expect(textHtml("**bir __ikki__ uch**", "")).toBe("<b>bir </b><b><i>ikki</i></b><b> uch</b>");
  });
  it("kesishgan yoki yopilmagan belgi teglarni buzmaydi", () => {
    expect(textHtml("__a **b__ c**", "")).toBe("__a <b>b__ c</b>");
    expect(textHtml("2 ** 3 va **ochiq", "")).toBe("2 ** 3 va **ochiq");
    expect(textHtml("@user__name", "")).toBe("@user__name");
    expect(textParts("", "x")).toEqual([]);
  });
});
