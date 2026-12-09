import { defaultSections, sectionsError } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { bodyOf, emptyDraft, mergeInto, resize, splitLast } from "./quick";

describe("T-335 tez test formasi", () => {
  it("savollar soni o'zgarsa oxirgi bo'lim cho'ziladi yoki qisqaradi", () => {
    const two = splitLast(defaultSections(30), 5, "numeric");
    expect(two.map((s) => [s.from, s.to, s.type])).toEqual([
      [1, 25, "choice"],
      [26, 30, "numeric"],
    ]);
    expect(sectionsError(resize(two, 35), 35)).toBeNull();
    expect(resize(two, 20).map((s) => [s.from, s.to])).toEqual([[1, 20]]);
  });

  it("bo'lim olib tashlansa savollari oldingisiga qo'shiladi", () => {
    const two = splitLast(defaultSections(10), 2, "text");
    expect(mergeInto(two, 1)).toEqual(defaultSections(10));
  });

  it("«yopilgach» natija uchun yopilish vaqti shart", () => {
    const d = { ...emptyDraft(), title: "Sinov", showResult: "AFTER_CLOSE" as const };
    expect(bodyOf(d)).toEqual({ error: "«Test yopilgach» uchun yopilish vaqtini belgilang" });
    expect("body" in bodyOf({ ...d, closes: "2026-12-20T18:00" })).toBe(true);
  });
});
