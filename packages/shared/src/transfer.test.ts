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
const account = {
  ...{ role: "STUDENT" as const, permissions: [] as string[], salaryUzs: null, isBlocked: false },
  ...{ blockedReason: null, lastSeenAt: null, registeredAt: at },
};
const student = (id: string, x: Partial<TransferFile["students"][number]> = {}) => ({
  ...{ id, ...person, ...account, fullName: null, accepted: true, access: "AUTO" as const },
  ...{ groupId: null, lastGroup: null, joinedAt: null, discountPct: null, discountUzs: null, createdAt: at },
  ...{ acceptedAt: null, acceptedBy: null, parentPhones: [], deletedAt: null },
  ...x,
});
const group = (id: string, isActive: boolean) => ({
  ...{ id, name: id, schedule: null, priceUzs: null, isActive, createdAt: at },
  ...{ billingMode: null, billingDay: null, termEndsAt: null, deletedAt: null },
});
const pay = (id: string, studentId: string) => ({
  ...{ id, studentId, amount: 1000, method: "CASH" as const, paidAt: at, startsAt: null, endsAt: null },
  ...{ status: "APPROVED" as const, note: null, plan: null, receipt: false, submittedBy: null },
  ...{ reviewedBy: null, reviewedAt: null, deletedAt: null },
});
const file: TransferFile = {
  ...{ format: TRANSFER_FORMAT, exportedAt: at, planPriceUzs: null },
  groups: [group("g", true), group("eski", false), { ...group("ochgan", false), deletedAt: at }],
  students: [
    student("guruhda", { groupId: "g" }),
    student("arxivda", { groupId: "eski" }),
    student("chiqqan", { lastGroup: { id: "ochirilgan", name: "Oʻchirilgan guruh" } }),
    student("tolagan"),
    student("ochirilgan", { deletedAt: at, accepted: false }),
    student("yozuvsiz"),
    student("begona", { accepted: false, groupId: "g" }),
  ],
  parents: ["guruhda", "tolagan", "begona"].map((studentId) => ({
    ...{ id: "ota", studentId, ...person, ...account, linkPhone: null, flags: [] },
    ...{ reviewedBy: null, reviewedAt: null, rejectReason: null },
    ...{ status: "APPROVED" as const, createdAt: at, deletedAt: null },
  })),
  payments: [
    pay("1", "tolagan"),
    pay("2", "begona"),
    { ...pay("3", "ochirilgan"), deletedAt: at },
    { ...pay("4", "tolagan"), status: "REJECTED" },
  ],
  attendance: [
    {
      ...{ studentId: "guruhda", groupId: "g", date: "2026-12-07", status: "PRESENT" as const },
      ...{ homework: null, note: null, markedBy: null, deletedAt: null },
    },
  ],
  results: [
    {
      ...{
        id: "r",
        testId: "t",
        studentId: "begona",
        name: "A",
        line: 1,
        phone: null,
        title: "T",
        date: "2026-12-07",
      },
      ...{
        published: true,
        correct: 1,
        wrong: 1,
        blank: 0,
        percent: 50,
        questions: 2,
        score: 1,
        grade: null,
      },
      ...{ answers: "cw", deletedAt: null },
    },
  ],
  ...{ others: [], subscriptions: [], followUps: [], attempts: [], messages: [], broadcasts: [] },
  ...{ deliveries: [], aiMessages: [], lessons: [], plans: [], salaries: [] },
  ...{ plannedBroadcasts: [], papers: [], absences: [], answers: [], tests: [], questions: [] },
  ...{ examTemplates: [], settings: [], photos: [] },
};

describe("T-408 maʼlumotlar fayli (BR-E01)", () => {
  it("BR-E01: arxiv guruhdagi va guruhdan chiqqan oʻquvchi tugatgan, begona va oʻqimagan esa yoʻq", () => {
    expect(Object.fromEntries(transferStatuses(file))).toEqual({
      ...{ guruhda: "STUDYING", arxivda: "ARCHIVED", chiqqan: "LEFT", tolagan: "LEFT" },
      ...{ yozuvsiz: "NONE", begona: "NONE", ochirilgan: "DELETED" },
    });
  });

  it("BR-E01: sonlar Excel qatorlariga teng, ikki farzandli ota-ona bitta", () => {
    expect(transferCounts(file)).toEqual({
      ...{ groups: 3, archivedGroups: 1, deletedGroups: 1, students: 5, finished: 3, deletedStudents: 1 },
      ...{ parents: 1, attendance: 1, payments: 4, voidPayments: 2, results: 1 },
      ...{ messages: 0, aiMessages: 0, broadcasts: 0, subscriptions: 0 },
    });
  });

  it("BR-E01: sxemada yo'q maydon tushib qoladi, boshqa versiya rad etiladi", () => {
    const extra = { ...file, students: [{ ...student("x"), parentCode: "maxfiy" }], tokens: ["maxfiy"] };
    expect(JSON.stringify(transferFile.parse(extra))).not.toContain("maxfiy");
    expect(transferFile.safeParse({ ...file, format: "skd/1" }).success).toBe(false);
  });
});
