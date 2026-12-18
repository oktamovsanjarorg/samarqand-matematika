import type { FollowUpView, PaymentStudentRow } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { debtLine } from "./debt";

const NOW = Date.parse("2026-12-17T10:00:00Z");
const row = (p: Partial<PaymentStudentRow>): PaymentStudentRow => ({
  id: "1",
  name: "Ali Valiyev",
  phone: null,
  parentPhone: null,
  groupName: null,
  free: false,
  discount: null,
  priceUzs: null,
  paidUntil: null,
  expiredAt: null,
  lastPayment: null,
  followUps: [],
  reachable: true,
  ...p,
});
const promise = (promisedAt: string): FollowUpView => ({
  id: "f",
  kind: "PROMISE",
  note: null,
  promisedAt,
  by: null,
  createdAt: "2026-12-10T00:00:00Z",
});
const text = (p: Partial<PaymentStudentRow>) => debtLine(row(p), "2026-12-17", NOW).text;

describe("debtLine (BR-B10, R-08)", () => {
  it("va'da bo'lmasa necha kun o'tgani", () => {
    expect(text({ expiredAt: "2026-12-09T09:00:00Z" })).toBe("8 kun oʻtgan");
    expect(text({})).toBe("Toʻlov qilinmagan");
  });

  it("va'da holati ustun turadi", () => {
    expect(text({ followUps: [promise("2026-12-20")] })).toBe("20.12 gacha vaʼda berdi");
    expect(text({ followUps: [promise("2026-12-17")] })).toBe("Bugunga vaʼda bergan");
    expect(text({ followUps: [promise("2026-12-05")] })).toBe("Vaʼda muddati oʻtdi: 05.12");
  });
});
