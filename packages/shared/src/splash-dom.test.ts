import { describe, expect, it } from "vitest";
import { initDataUserId } from "./splash-dom";

describe("T-366 initData'dagi Telegram ID", () => {
  it("ID o'qiladi; buzuq yoki bo'sh ma'lumotda null", () => {
    const user = JSON.stringify({ id: 42, first_name: "A" });
    expect(initDataUserId(new URLSearchParams({ user, hash: "x" }).toString())).toBe("42");
    expect(initDataUserId("user=%7Bbuzuq")).toBeNull();
    expect(initDataUserId("hash=x")).toBeNull();
  });
});
