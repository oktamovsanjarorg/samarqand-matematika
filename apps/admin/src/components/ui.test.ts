import { describe, expect, it } from "vitest";
import { initials } from "./ui";

describe("initials (T-287)", () => {
  it("ikki so'zgacha bosh harf, bo'sh ism → ?", () => {
    expect(initials("Karimov Aziz")).toBe("KA");
    expect(initials("  olimova dilnoza bahodir qizi ")).toBe("OD");
    expect(initials("Sobirov")).toBe("S");
    expect(initials("")).toBe("?");
    expect(initials(null)).toBe("?");
  });
});
