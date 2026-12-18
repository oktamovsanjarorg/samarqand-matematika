import { describe, expect, it } from "vitest";
import { itemCell, offlineCell, quickCell } from "./cells";

const item = (result: "CORRECT" | "WRONG" | "MANUAL", response: unknown) =>
  ({ result, response, answer: null, solution: "", question: {} }) as Parameters<typeof itemCell>[0];

describe("natija panjarasi katagi", () => {
  it("to'g'ri, xato, javobsiz va ustoz tekshiradigan savol", () => {
    expect(itemCell(item("CORRECT", { value: "1" }))).toBe("full");
    expect(itemCell(item("WRONG", { value: "1" }))).toBe("miss");
    expect(itemCell(item("WRONG", null))).toBe("none");
    expect(itemCell(item("MANUAL", { text: "x" }))).toBe("none");
  });
  it("BR-W04: rasmsiz to'g'ri javob ball bermaydi", () => {
    expect(itemCell(item("CORRECT", { value: "1" }), true)).toBe("miss");
  });
  it("tez va offline test", () => {
    expect(["correct", "wrong", "blank", "void"].map((s) => quickCell(s as "void"))).toEqual([
      "full",
      "miss",
      "none",
      "none",
    ]);
    expect([..."cw-"].map(offlineCell)).toEqual(["full", "miss", "none"]);
  });
});
