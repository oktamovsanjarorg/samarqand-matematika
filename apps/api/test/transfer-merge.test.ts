import type { TransferFile, TransferRow } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { mergeDeleted } from "../src/transfer/transfer-merge";

const at = "2026-12-01T10:00:00+05:00";
const person = { firstName: "A", lastName: null, username: null };
const account = {
  ...{ role: "STUDENT" as const, permissions: [], salaryUzs: null, isBlocked: false, blockedReason: null },
  ...{ lastSeenAt: null, registeredAt: at },
};
const student = (id: string, x: Partial<TransferRow<"students">> = {}): TransferRow<"students"> => ({
  ...{ id, ...person, telegramId: null, phone: null, ...account, fullName: id },
  ...{ acceptedAt: null, acceptedBy: null },
  ...{ accepted: true, access: "AUTO", groupId: null, lastGroup: null, joinedAt: null, discountPct: null },
  ...{ discountUzs: null, parentPhones: [], createdAt: at, deletedAt: null },
  ...x,
});
const gone = (id: string, day: number, x: Partial<TransferRow<"students">> = {}) =>
  student(id, { deletedAt: `2026-12-${day}T10:00:00+05:00`, ...x });
const mark = (studentId: string, deletedAt: string | null): TransferRow<"attendance"> => ({
  ...{ studentId, groupId: "g", date: "2026-12-07", status: "PRESENT", homework: null, note: null },
  ...{ markedBy: null, deletedAt },
});
const file = (students: TransferRow<"students">[], x: Partial<TransferFile> = {}): TransferFile => ({
  ...{ format: "skd/2", exportedAt: at, planPriceUzs: null, groups: [], students, parents: [], others: [] },
  ...{ payments: [], subscriptions: [], followUps: [], attendance: [], results: [], attempts: [] },
  ...{ messages: [], broadcasts: [], deliveries: [], aiMessages: [], lessons: [], plans: [], salaries: [] },
  ...{ papers: [], absences: [], answers: [], tests: [], questions: [], examTemplates: [], settings: [] },
  ...{ plannedBroadcasts: [], photos: [] },
  ...x,
});
const ids = (f: TransferFile) => f.students.map((s) => s.id).sort();

describe("T-410 oʻchirilib qayta qoʻshilganlar (BR-E01)", () => {
  it("BR-E01: Telegram boʻyicha bitta odam: hozirgisi, u boʻlmasa oxirgi oʻchirilgani qoladi", () => {
    const f = file([
      student("hozir", { telegramId: "1" }),
      gone("eski", 10, { telegramId: "1" }),
      gone("birinchi", 10, { telegramId: "2" }),
      gone("oxirgi", 12, { telegramId: "2" }),
    ]);
    expect(ids(mergeDeleted(f))).toEqual(["hozir", "oxirgi"]);
  });

  it("BR-E01: oʻquvchi boʻlib oʻchirilgan ota-ona Oʻquvchilarda chiqmaydi", () => {
    const link = { linkPhone: null, flags: [], reviewedBy: null, reviewedAt: null, rejectReason: null };
    const parent = {
      ...person,
      ...account,
      ...link,
      id: "ota",
      studentId: "bola",
      telegramId: "5",
      phone: null,
    };
    const parents = [{ ...parent, status: "APPROVED" as const, createdAt: at, deletedAt: null }];
    const f = file([student("bola"), gone("adashgan", 10, { telegramId: "5" })], { parents });
    expect(ids(mergeDeleted(f))).toEqual(["bola"]);
  });

  it("BR-E01: Telegram'siz yozuv faqat ismi bilan raqami yoki guruhi ham mos kelsa birlashadi", () => {
    const f = file([
      student("hozir", { fullName: "Ali Valiyev", phone: "+998901112233", groupId: "g" }),
      gone("raqami", 10, { fullName: "ali  valiyev", phone: "998901112233" }),
      gone("guruhi", 10, { fullName: "Ali Valiyev", lastGroup: { id: "g", name: "G" } }),
      gone("ismdosh", 10, { fullName: "Ali Valiyev", phone: "+998907778899" }),
      gone("ukasi", 10, { fullName: "Vali Valiyev", phone: "+998901112233" }),
      gone("boshqa-telegram", 10, { fullName: "Ali Valiyev", phone: "+998901112233", telegramId: "9" }),
    ]);
    expect(ids(mergeDeleted(f))).toEqual(["boshqa-telegram", "hozir", "ismdosh", "ukasi"]);
  });

  it("BR-E01: bir kunning davomati ikki marta chiqmaydi, bazadagisi qoladi", () => {
    const f = file([student("hozir", { telegramId: "1" }), gone("eski", 10, { telegramId: "1" })], {
      attendance: [mark("eski", at), mark("hozir", null)],
    });
    expect(mergeDeleted(f).attendance).toEqual([mark("hozir", null)]);
  });
});
