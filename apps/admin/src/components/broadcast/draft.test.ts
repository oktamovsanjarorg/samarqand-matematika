import { describe, expect, it } from "vitest";
import { wrap } from "./draft";

describe("T-363 matnni belgilash", () => {
  it("tanlangan so'z o'raladi, chetidagi bo'shliq tashqarida; qayta bosilsa belgi olinadi", () => {
    const r = wrap("dars ertaga bor", 4, 12, "**");
    expect(r.text).toBe("dars **ertaga** bor");
    expect(r.text.slice(r.from, r.to)).toBe("ertaga");
    expect(wrap(r.text, r.from, r.to, "**")).toEqual({ text: "dars ertaga bor", from: 5, to: 11 });
  });
  it("hech narsa tanlanmagan bo'lsa kursor belgilar orasida", () => {
    expect(wrap("ab", 1, 1, "__")).toEqual({ text: "a____b", from: 3, to: 3 });
  });
});
