import { describe, expect, it } from "vitest";
import { nextBlank, questionsOf } from "./quick-sheet";

const sections = [
  { title: "", from: 1, to: 3, type: "choice" as const, options: 4, points: 1 },
  { title: "", from: 4, to: 4, type: "numeric" as const, options: 4, points: 2 },
];

describe("T-338 tez kiritish", () => {
  it("savollar bo'limlari bilan", () => {
    expect(questionsOf(sections).map((x) => [x.q, x.s.type])).toEqual([
      [1, "choice"],
      [2, "choice"],
      [3, "choice"],
      [4, "numeric"],
    ]);
  });

  it("keyingi bo'sh variantli savolga o'tadi, oxirida boshidan", () => {
    const list = questionsOf(sections);
    expect(nextBlank(list, { "1": "a" }, 1)).toBe(2);
    expect(nextBlank(list, { "1": "a", "3": "c" }, 3)).toBe(2);
    expect(nextBlank(list, { "1": "a", "2": "b", "3": "c" }, 3)).toBeNull();
  });
});
