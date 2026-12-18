import { STAFF_PERMISSIONS } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { canOpen, navGroups } from "../components/layout/nav";
import { paymentsState, permissionsOf, setPayments, togglePermission } from "./permissions";

const labels = (role: "TEACHER" | "ASSISTANT", perms = [...STAFF_PERMISSIONS]) =>
  navGroups(role, perms).flatMap((g) => g.items.map((i) => i.label));

describe("T-199 yordamchi huquqlari (admin)", () => {
  it("ustozda hammasi; eski sessiyada (huquqsiz) ham hammasi; yordamchida berilgani", () => {
    expect(permissionsOf({ role: "TEACHER", permissions: [] })).toHaveLength(STAFF_PERMISSIONS.length);
    expect(permissionsOf({ role: "ASSISTANT" })).toHaveLength(STAFF_PERMISSIONS.length);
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
    // R-06: har kungi ish, keyin tahlil
    expect(only).toEqual(["Bugun", "Toʻlovlar", "Statistika", "AI yordamchi"]);
    expect(labels("ASSISTANT")).not.toContain("Sozlamalar");
    expect(labels("TEACHER")).toContain("Sozlamalar");
    expect(labels("ASSISTANT", ["GROUPS"])).toEqual(expect.arrayContaining(["Testlar", "Guruhlar"]));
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

describe("t1218 to'lov statistikasini yashirish", () => {
  it("yashirilsa faqat CASH, ochilsa PAYMENTS; o'chirilsa ikkalasi ham yo'q", () => {
    expect(setPayments(["CONTENT", "PAYMENTS"], true, true)).toEqual(["CONTENT", "CASH"]);
    expect(setPayments(["CONTENT", "CASH"], true, false)).toEqual(["CONTENT", "PAYMENTS"]);
    expect(setPayments(["PAYMENTS", "CASH"], false, false)).toEqual([]);
    expect(paymentsState(["CASH"])).toEqual({ on: true, hidden: true });
    expect(paymentsState(["PAYMENTS", "CASH"])).toEqual({ on: true, hidden: false });
    expect(paymentsState(["CONTENT"])).toEqual({ on: false, hidden: false });
  });

  it("faqat naqd huquqida To'lovlar menyusi ochiq", () => {
    expect(labels("ASSISTANT", ["CASH"])).toContain("Toʻlovlar");
    expect(canOpen("/payments", ["CASH"])).toBe(true);
  });
});
