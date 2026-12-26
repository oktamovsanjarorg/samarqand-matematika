import { describe, expect, it } from "vitest";
import {
  TRANSFER_FORMAT,
  transferCounts,
  transferFile,
  transferStatuses,
  type TransferFile,
} from "./transfer";

const at = "2026-12-01T10:00:00+05:00";
const person = { telegramId: null, firstName: "A", lastName: null, username: null, phone: null };
const student = (id: string, x: Partial<TransferFile["students"][number]> = {}) => ({
  ...{ id, ...person, isBlocked: false, fullName: null, accepted: true, access: "AUTO" as const },
  ...{ groupId: null, lastGroup: null, joinedAt: null, discountPct: null, discountUzs: null, createdAt: at },
  ...x,
});
const group = (id: string, isActive: boolean) => ({
  ...{ id, name: id, schedule: null, priceUzs: null, isActive, createdAt: at },
});
const pay = (id: string, studentId: string) => ({
  ...{ id, studentId, amount: 1000, method: "CASH" as const, paidAt: at, startsAt: null, endsAt: null },
});
const file: TransferFile = {
  ...{ format: TRANSFER_FORMAT, exportedAt: at, planPriceUzs: null },
  groups: [group("g", true), group("eski", false)],
  students: [
    student("guruhda", { groupId: "g" }),
    student("arxivda", { groupId: "eski" }),
    student("chiqqan", { lastGroup: { id: "ochirilgan", name: "Oʻchirilgan guruh" } }),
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
  it("BR-E01: arxiv guruhdagi va guruhdan chiqqan oʻquvchi tugatgan, begona va oʻqimagan esa yoʻq", () => {
    expect(Object.fromEntries(transferStatuses(file))).toEqual({
      ...{ guruhda: "STUDYING", arxivda: "ARCHIVED", chiqqan: "LEFT", tolagan: "LEFT" },
      ...{ yozuvsiz: "NONE", begona: "NONE" },
    });
  });

  it("BR-E01: sonlar Excel qatorlariga teng, ikki farzandli ota-ona bitta", () => {
    expect(transferCounts(file)).toEqual({
      ...{ groups: 2, archivedGroups: 1, students: 4, finished: 3 },
      ...{ parents: 1, attendance: 1, payments: 2, results: 1 },
    });
  });

  it("BR-E01: sxemada yo'q maydon tushib qoladi, boshqa versiya rad etiladi", () => {
    const extra = { ...file, students: [{ ...student("x"), parentCode: "maxfiy" }], tokens: ["maxfiy"] };
    expect(JSON.stringify(transferFile.parse(extra))).not.toContain("maxfiy");
    expect(transferFile.safeParse({ ...file, format: "skd/1" }).success).toBe(false);
  });
});
