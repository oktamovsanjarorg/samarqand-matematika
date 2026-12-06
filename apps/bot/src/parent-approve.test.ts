import { describe, expect, it } from "vitest";
import { approveOutcome } from "./parent-approve";

describe("T-305: ota-ona so'rovidagi Tasdiqlash tugmasi", () => {
  it("tasdiqlansa xabar oxiriga natija yoziladi", () => {
    expect(approveOutcome({ status: "done", parent: "Ota", student: "Ali" })).toEqual({
      toast: "Tasdiqlandi",
      note: "✅ Tasdiqlandi: Ota → Ali",
    });
  });

  it("boshqa xodim hal qilgan bo'lsa qaysi holatda ekani ko'rinadi", () => {
    const base = { status: "already", parent: "Ota", student: "Ali" } as const;
    expect(approveOutcome({ ...base, current: "APPROVED" }).note).toContain("Avval tasdiqlangan");
    expect(approveOutcome({ ...base, current: "REJECTED" }).note).toContain("Avval rad etilgan");
  });

  it("ruxsat yo'q yoki tarmoq xatosi: xabar o'zgarmaydi", () => {
    expect(approveOutcome({ status: "forbidden" }).note).toBeNull();
    expect(approveOutcome(null).note).toBeNull();
  });
});
