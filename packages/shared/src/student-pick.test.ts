import { describe, expect, it } from "vitest";
import { newStudentMerge, newStudentPick, parseNewStudentMerge, parseNewStudentPick } from "./profile";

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

describe("T-221 birlashtirish tugmasi (callback_data)", () => {
  it("BR-S10: qaytadan o'qiladi, 64 baytdan oshmaydi, buzilgani rad etiladi", () => {
    expect(parseNewStudentMerge(newStudentMerge(cuid, cuid))).toEqual({ studentId: cuid, manualId: cuid });
    expect(Buffer.byteLength(newStudentMerge(cuid, cuid))).toBeLessThanOrEqual(64);
    for (const bad of ["nm", `nm:${cuid}`, `nm:${cuid}:-`, `ng:${cuid}:${cuid}`, `nm:${cuid}:${cuid}:1`])
      expect(parseNewStudentMerge(bad)).toBeNull();
  });
});
