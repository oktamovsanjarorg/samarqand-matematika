import { describe, expect, it } from "vitest";
import { newStudentPick, parseNewStudentPick } from "./profile";

const cuid = "cmx3e8pbl00c5hr3u8lbs60pf";

describe("T-196 guruh tugmasi (callback_data)", () => {
  it("guruh va guruhsiz holat qaytadan o'qiladi", () => {
    expect(parseNewStudentPick(newStudentPick(cuid, cuid))).toEqual({ studentId: cuid, groupId: cuid });
    expect(parseNewStudentPick(newStudentPick(cuid, null))).toEqual({ studentId: cuid, groupId: null });
  });

  it("Telegram chegarasi: 64 baytdan oshmaydi", () => {
    expect(Buffer.byteLength(newStudentPick(cuid, cuid))).toBeLessThanOrEqual(64);
  });

  it("begona yoki buzilgan qiymat rad etiladi", () => {
    for (const bad of [
      "",
      "ng",
      "ng:",
      `ng:${cuid}`,
      `ng:${cuid}:`,
      `xx:${cuid}:-`,
      `ng:${cuid}:-:1`,
      "ng:A B:-",
    ])
      expect(parseNewStudentPick(bad)).toBeNull();
  });
});
