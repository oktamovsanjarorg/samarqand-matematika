import { describe, expect, it } from "vitest";
import { parentText } from "./AttendanceMonth";

describe("parentText", () => {
  it("sanalar bilan keldi/kelmadi/kechikdi ro'yxati", () => {
    const r = {
      userId: "u",
      name: "Ali",
      marks: {
        "2026-12-02": "PRESENT",
        "2026-12-04": "PRESENT",
        "2026-12-06": "ABSENT",
        "2026-12-08": "LATE",
      },
      counts: { PRESENT: 2, ABSENT: 1, LATE: 1 },
    } as never;
    const dates = ["2026-12-02", "2026-12-04", "2026-12-06", "2026-12-08"];
    const t = parentText(r, dates, "2026-12");
    expect(t).toContain("12.2026");
    expect(t).toContain("02.12, 04.12");
    expect(t).toContain("06.12");
    expect(t).toContain("08.12");
  });
});
