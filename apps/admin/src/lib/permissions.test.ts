import { STAFF_PERMISSIONS } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { canOpen, navGroups } from "../components/layout/nav";
import { permissionsOf, togglePermission } from "./permissions";

const labels = (role: "TEACHER" | "ASSISTANT", perms = [...STAFF_PERMISSIONS]) =>
  navGroups(role, perms).flatMap((g) => g.items.map((i) => i.label));

describe("T-199 yordamchi huquqlari (admin)", () => {
  it("ustozda hammasi; eski sessiyada (huquqsiz) ham hammasi; yordamchida berilgani", () => {
    expect(permissionsOf({ role: "TEACHER", permissions: [] })).toHaveLength(6);
    expect(permissionsOf({ role: "ASSISTANT" })).toHaveLength(6);
    expect(permissionsOf({ role: "ASSISTANT", permissions: ["PAYMENTS"] })).toEqual(["PAYMENTS"]);
    expect(permissionsOf(null)).toEqual([]);
  });

  it("belgilash tartibni saqlaydi, takror qo'shmaydi", () => {
    expect(togglePermission(["PAYMENTS"], "CONTENT", true)).toEqual(["CONTENT", "PAYMENTS"]);
    expect(togglePermission(["CONTENT", "PAYMENTS"], "CONTENT", true)).toEqual(["CONTENT", "PAYMENTS"]);
    expect(togglePermission(["CONTENT", "PAYMENTS"], "CONTENT", false)).toEqual(["PAYMENTS"]);
  });

  it("menyuda faqat berilgan bo'limlar, bo'sh guruh ko'rinmaydi; sozlamalar faqat ustozda", () => {
    const only = labels("ASSISTANT", ["PAYMENTS"]);
    // T-209: menyu boshida har kungi ish, keyin AI yordamchi
    expect(only).toEqual(["Bosh sahifa", "Toʻlovlar", "AI yordamchi", "Statistika"]);
    expect(labels("ASSISTANT")).not.toContain("Sozlamalar");
    expect(labels("TEACHER")).toContain("Sozlamalar");
    expect(labels("ASSISTANT", ["GROUPS"])).toEqual(
      expect.arrayContaining(["Davomat", "Offline", "Guruhlar"]),
    );
    expect(labels("ASSISTANT", ["GROUPS"])).not.toContain("Oʻquvchilar");
  });
});

describe("T-199 bosh sahifa havolalari", () => {
  it("yopiq bo'limga havola yashiriladi, huquqsiz sahifa doim ochiq", () => {
    expect(canOpen("/weekly/abc/review", ["PAYMENTS"])).toBe(false);
    expect(canOpen("/students?filter=expiring", ["STUDENTS"])).toBe(true);
    expect(canOpen("/content", ["TESTS"])).toBe(false);
    expect(canOpen("/stats", [])).toBe(true);
    expect(canOpen("/ai/chats", ["CONTENT"])).toBe(false);
    expect(canOpen("/ai", [])).toBe(true);
    expect(canOpen("/attendance?group=x", ["STUDENTS"])).toBe(false);
  });
});
