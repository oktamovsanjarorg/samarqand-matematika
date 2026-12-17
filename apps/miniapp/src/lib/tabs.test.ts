import { describe, expect, it } from "vitest";
import { activeTab } from "./tabs";

describe("pastki menyu: tanlangan tab", () => {
  it("o'quvchi ichki sahifalari", () => {
    expect(activeTab("/", false)).toBe("/");
    expect(activeTab("/lessons/abc", false)).toBe("/practice");
    expect(activeTab("/weekly/abc", false)).toBe("/practice");
    expect(activeTab("/offline/abc", false)).toBe("/results");
    expect(activeTab("/billing", false)).toBe("/profile");
  });
  it("ota-ona", () => {
    expect(activeTab("/children/abc/billing", true)).toBe("/");
    expect(activeTab("/messages", true)).toBe("/messages");
  });
});
