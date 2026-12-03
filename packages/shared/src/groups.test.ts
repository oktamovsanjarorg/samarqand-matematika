import { describe, expect, it } from "vitest";
import { attendanceNotifies } from "./groups";

describe("davomat xabari sanasi (T-242, BR-G03)", () => {
  it("BR-G03: bugun va kecha xabar boradi, undan eski kunlar jim", () => {
    expect(attendanceNotifies("2026-12-03", "2026-12-03")).toBe(true);
    expect(attendanceNotifies("2026-12-02", "2026-12-03")).toBe(true);
    expect(attendanceNotifies("2026-12-01", "2026-12-03")).toBe(false);
    expect(attendanceNotifies("2026-11-30", "2026-12-01")).toBe(true);
    expect(attendanceNotifies("2026-11-02", "2026-12-03")).toBe(false);
  });
});
