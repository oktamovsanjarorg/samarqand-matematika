import { describe, expect, it } from "vitest";
import { nextStatus } from "./use-month-draft";

describe("nextStatus: bir bosish aylanishi", () => {
  it("bo'sh → keldi → kelmadi → kechikdi → keldi", () => {
    expect(nextStatus(undefined)).toBe("PRESENT");
    expect(nextStatus("PRESENT")).toBe("ABSENT");
    expect(nextStatus("ABSENT")).toBe("LATE");
    expect(nextStatus("LATE")).toBe("PRESENT");
  });
});
