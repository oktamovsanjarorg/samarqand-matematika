import { describe, expect, it } from "vitest";
import { followUpInput, promiseBroken } from "./debtors";

describe("T-361 qarzdor bilan ishlash (BR-B10)", () => {
  it("va'dada sana, sababda matn majburiy", () => {
    expect(followUpInput.safeParse({ kind: "CALL" }).success).toBe(true);
    expect(followUpInput.safeParse({ kind: "PROMISE" }).success).toBe(false);
    expect(followUpInput.safeParse({ kind: "PROMISE", promisedAt: "2026-13-40" }).success).toBe(false);
    expect(followUpInput.safeParse({ kind: "PROMISE", promisedAt: "2026-12-15" }).success).toBe(true);
    expect(followUpInput.safeParse({ kind: "REASON", note: "  " }).success).toBe(false);
    expect(followUpInput.safeParse({ kind: "REMIND" }).success).toBe(false);
  });
  it("va'da kunining o'zida hali buzilmagan", () => {
    expect(promiseBroken({ promisedAt: "2026-12-11" }, "2026-12-11")).toBe(false);
    expect(promiseBroken({ promisedAt: "2026-12-10" }, "2026-12-11")).toBe(true);
    expect(promiseBroken({ promisedAt: null }, "2026-12-11")).toBe(false);
    expect(promiseBroken(null, "2026-12-11")).toBe(false);
  });
});
