import { describe, expect, it } from "vitest";
import { transferCounts, transferFile, type TransferFile } from "./transfer";

const at = "2026-12-01T10:00:00+05:00";
const person = { telegramId: null, firstName: "A", lastName: null, username: null, phone: null };
const student = (id: string, x: Partial<TransferFile["students"][number]> = {}) => ({
  ...{ id, ...person, isBlocked: false, fullName: null, accepted: true, access: "AUTO" as const },
  ...{ groupId: null, joinedAt: null, discountPct: null, discountUzs: null, createdAt: at },
  ...x,
});
const pay = (id: string, studentId: string) => ({
  ...{ id, studentId, amount: 1000, method: "CASH" as const, paidAt: at, startsAt: null, endsAt: null },
});
const file: TransferFile = {
  ...{ format: "skd/1", exportedAt: at, planPriceUzs: null },
  groups: [{ id: "g", name: "G", schedule: null, priceUzs: null, isActive: false, createdAt: at }],
  students: [
    student("guruhda", { groupId: "g" }),
    student("tolagan"),
    student("yozuvsiz"),
    student("begona", { accepted: false, groupId: "g" }),
  ],
  parents: ["guruhda", "tolagan", "begona"].map((studentId) => ({ id: "ota", studentId, ...person })),
  payments: [pay("1", "tolagan"), pay("2", "begona")],
  attendance: [
    {
      ...{ studentId: "guruhda", groupId: "g", date: "2026-12-07", status: "PRESENT" as const },
      ...{ homework: null, note: null },
    },
  ],
  results: [{ id: "r", studentId: "begona", title: "T", date: "2026-12-07", correct: 1, questions: 2 }],
};

describe("T-408 maʼlumotlar fayli (BR-E01)", () => {
  it("BR-E01: begona va yozuvsiz guruhsiz sanalmaydi, ikki farzandli ota-ona bitta", () => {
    expect(transferCounts(file)).toEqual({
      ...{ groups: 1, students: 2, parents: 1, attendance: 1, payments: 1, results: 0 },
    });
  });

  it("BR-E01: sxemada yo'q maydon tushib qoladi, boshqa versiya rad etiladi", () => {
    const extra = { ...file, students: [{ ...student("x"), parentCode: "maxfiy" }], tokens: ["maxfiy"] };
    expect(JSON.stringify(transferFile.parse(extra))).not.toContain("maxfiy");
    expect(transferFile.safeParse({ ...file, format: "skd/2" }).success).toBe(false);
  });
});
