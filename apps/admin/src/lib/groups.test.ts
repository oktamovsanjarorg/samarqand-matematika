import { describe, expect, it } from "vitest";
import { activeGroups, tashkentToday, byUsage } from "./groups";

describe("tashkentToday", () => {
  it("UTC kechqurun Toshkentda ertangi kun", () => {
    expect(tashkentToday(new Date("2026-11-20T19:30:00Z"))).toBe("2026-11-21");
    expect(tashkentToday(new Date("2026-11-20T18:59:00Z"))).toBe("2026-11-20");
  });
});

describe("T-296: activeGroups", () => {
  it("tugatilgan guruhni tanlovdan chiqaradi", () => {
    const g = (id: string, isActive: boolean) =>
      ({ id, name: id, schedule: null, isActive, studentCount: 0 }) as Parameters<
        typeof activeGroups
      >[0] extends (infer T)[] | undefined
        ? T
        : never;
    expect(activeGroups([g("a", true), g("b", false)]).map((x) => x.id)).toEqual(["a"]);
    expect(activeGroups(undefined)).toEqual([]);
  });
});

describe("T-297: byUsage", () => {
  it("koʻp tanlangan guruh oldinga chiqadi, tenglar oʻz tartibida", () => {
    const gs = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    expect(byUsage(gs, { c: 5, b: 2 }).map((g) => g.id)).toEqual(["c", "b", "a", "d"]);
    expect(byUsage(gs, {}).map((g) => g.id)).toEqual(["a", "b", "c", "d"]);
  });
});
