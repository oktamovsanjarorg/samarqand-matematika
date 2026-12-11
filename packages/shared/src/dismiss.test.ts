import { describe, expect, it } from "vitest";
import { DISMISS_MS, isDismissed, parseDismissed, reconcileDismissed } from "./dismiss";

const NOW = 1_800_000_000_000;
const item = (count: number, key = "ish:a") => ({ key, count });

describe("T-357 ishlarni yashirish", () => {
  const map = { "ish:a": { count: 5, at: NOW } };
  it("son oshsa qaytadi, oshmasa yashirin", () => {
    expect(isDismissed(map, item(5), NOW)).toBe(true);
    expect(isDismissed(map, item(6), NOW)).toBe(false);
    expect(isDismissed(map, item(1, "ish:b"), NOW)).toBe(false);
  });
  it("hal bo'lmasa 7 kundan keyin yana chiqadi", () => {
    expect(isDismissed(map, item(5), NOW + DISMISS_MS - 1)).toBe(true);
    expect(isDismissed(map, item(5), NOW + DISMISS_MS)).toBe(false);
  });
  it("ish bajarilib yangisi kelsa, kamroq bo'lsa ham ko'rinadi", () => {
    expect(isDismissed(reconcileDismissed(map, {}, "ish:"), item(4), NOW)).toBe(false);
    const fewer = reconcileDismissed(map, { "ish:a": 2 }, "ish:");
    expect(isDismissed(fewer, item(2), NOW)).toBe(true);
    expect(isDismissed(fewer, item(3), NOW)).toBe(false);
  });
  it("boshqa ro'yxat kalitlariga tegmaydi, o'zgarish bo'lmasa o'sha obyekt", () => {
    expect(reconcileDismissed(map, {}, "maslahat:")).toBe(map);
    expect(reconcileDismissed(map, { "ish:a": 9 }, "ish:")).toBe(map);
  });
  it("buzuq saqlangan qiymat", () => {
    expect(parseDismissed('{"a":5,"b":{"count":1,"at":2}}')).toEqual({ b: { count: 1, at: 2 } });
    expect(parseDismissed("{buzuq")).toEqual({});
    expect(parseDismissed(null)).toEqual({});
  });
});
