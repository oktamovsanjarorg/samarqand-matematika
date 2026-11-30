import { describe, expect, it } from "vitest";
import { effectivePermissions, STAFF_PERMISSIONS, staffAdd, staffPermissionsPatch } from "./staff";

describe("T-198 yordamchi huquqlari", () => {
  it("ustozda hammasi, yordamchida berilgani, o'quvchi va ota-onada yo'q", () => {
    expect(effectivePermissions("TEACHER", [])).toEqual([...STAFF_PERMISSIONS]);
    expect(effectivePermissions("ASSISTANT", ["PAYMENTS", "CONTENT"])).toEqual(["CONTENT", "PAYMENTS"]);
    expect(effectivePermissions("STUDENT", ["PAYMENTS"])).toEqual([]);
    expect(effectivePermissions("PARENT", ["CONTENT"])).toEqual([]);
  });

  it("takror va tartib tozalanadi, notanish huquq rad etiladi", () => {
    expect(staffPermissionsPatch.parse({ permissions: ["CHATS", "CONTENT", "CHATS"] })).toEqual({
      permissions: ["CONTENT", "CHATS"],
    });
    expect(staffPermissionsPatch.safeParse({ permissions: ["PLANS"] }).success).toBe(false);
    expect(staffPermissionsPatch.parse({ permissions: [] })).toEqual({ permissions: [] });
  });

  it("qo'shishda huquq berilmasa hammasi (avvalgi xulq)", () => {
    expect(staffAdd.parse({ userId: "u1" }).permissions).toEqual([...STAFF_PERMISSIONS]);
    expect(staffAdd.parse({ userId: "u1", permissions: ["TESTS"] }).permissions).toEqual(["TESTS"]);
  });
});
