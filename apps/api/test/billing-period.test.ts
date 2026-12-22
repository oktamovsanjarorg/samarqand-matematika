import { describe, expect, it } from "vitest";
import {
  periodFor,
  periodShare,
  ROLLING_RULE,
  shareAmount,
  type BillingRule,
} from "../src/billing/billing-period";

const d = (iso: string) => new Date(iso);
// Toshkent UTC+5: "2026-12-10T00:00 Toshkent" = "2026-12-09T19:00Z"
const calendar = (day: number): BillingRule => ({ mode: "CALENDAR", billingDay: day, termEndsAt: null });

describe("t1218, BR-B03: to'lov turiga qarab obuna davri", () => {
  const now = d("2026-12-15T07:00:00Z");

  it("ROLLING: hozirgi xatti-harakat (to'lagan sanadan +tarif kuni)", () => {
    expect(periodFor(ROLLING_RULE, now, null, 30).endsAt).toEqual(d("2027-01-14T07:00:00Z"));
    const end = d("2026-12-20T00:00:00Z");
    expect(periodFor(ROLLING_RULE, now, end, 30)).toEqual({
      startsAt: end,
      endsAt: d("2027-01-19T00:00:00Z"),
    });
  });

  it("CALENDAR: faol obuna yo'q: hozirdan keyingi birinchi N-sana", () => {
    // 15-dekabr, N=10: 10-yanvar Toshkent
    expect(periodFor(calendar(10), now, null, 30).endsAt).toEqual(d("2027-01-09T19:00:00Z"));
    // 5-dekabr, N=10: shu oyning 10-si
    expect(periodFor(calendar(10), d("2026-12-05T07:00:00Z"), null, 30).endsAt).toEqual(
      d("2026-12-09T19:00:00Z"),
    );
  });

  it("CALENDAR: faol obuna bo'lsa keyingi oyning shu sanasi (yil almashishi ham)", () => {
    const active = d("2027-01-09T19:00:00Z"); // 10-yanvar
    expect(periodFor(calendar(10), now, active, 30).endsAt).toEqual(d("2027-02-09T19:00:00Z"));
    const dec = d("2026-12-31T19:00:00Z"); // 1-yanvar 00:00 Toshkent
    expect(periodFor(calendar(1), now, dec, 30).endsAt).toEqual(d("2027-01-31T19:00:00Z"));
  });

  it("CALENDAR: 60 kunlik tarif ikki oy; eski oddiy obuna oxiri N-sanadan keyin bo'lsa ham kamida bir oy", () => {
    expect(periodFor(calendar(10), now, null, 60).endsAt).toEqual(d("2027-02-09T19:00:00Z"));
    const odd = d("2026-12-28T07:00:00Z");
    expect(periodFor(calendar(10), now, odd, 30).endsAt).toEqual(d("2027-01-09T19:00:00Z"));
  });

  it("TERM: hamma umumiy sanagacha; sana o'tgan bo'lsa oddiy davr", () => {
    const term: BillingRule = { mode: "TERM", billingDay: null, termEndsAt: d("2027-03-01T00:00:00Z") };
    expect(periodFor(term, now, null, 30)).toEqual({ startsAt: now, endsAt: d("2027-02-28T19:00:00Z") });
    const past: BillingRule = { mode: "TERM", billingDay: null, termEndsAt: d("2026-12-01T00:00:00Z") };
    expect(periodFor(past, now, null, 30).endsAt).toEqual(d("2027-01-14T07:00:00Z"));
    // sanagacha allaqachon to'langan: ikkinchi to'lov oddiy davr bilan uzaytiradi
    const paid = d("2027-02-28T19:00:00Z");
    expect(periodFor(term, now, paid, 30).endsAt).toEqual(d("2027-03-30T19:00:00Z"));
  });
});

describe("BR-B13: kalendar oyda to'liq bo'lmagan birinchi davr", () => {
  const rule = calendar(28);
  const now = d("2026-12-22T07:00:00Z");
  const quote = (lastEnd: Date | null, joined: Date | null = null, at = now) => {
    const share = periodShare(rule, at, lastEnd, joined);
    return [periodFor(rule, at, lastEnd, 30).endsAt, shareAmount(500_000, share, 30), share?.days ?? null];
  };
  const jan28 = d("2027-01-27T19:00:00Z");

  it("oldin ham, kechikib ham to'lasa muddat va summa bir xil; fevralga sakramaydi", () => {
    const end = d("2027-01-10T08:00:00Z");
    expect(quote(end)).toEqual([jan28, 290_000, 18]);
    expect(quote(end, null, d("2027-01-15T07:00:00Z"))).toEqual([jan28, 290_000, 18]);
  });

  it("N-sanada tugagan obuna: to'liq oy, to'liq narx (28 kunlik fevralda ham)", () => {
    expect(quote(jan28)).toEqual([d("2027-02-27T19:00:00Z"), 500_000, null]);
    expect(quote(d("2027-02-27T19:00:00Z"))).toEqual([d("2027-03-27T19:00:00Z"), 500_000, null]);
  });

  it("yangi o'quvchi guruhga qo'shilgan kunidan, oldin qo'shilgani yoki eski qarzdor to'liq to'laydi", () => {
    const dec28 = d("2026-12-27T19:00:00Z");
    expect(quote(null, d("2026-12-09T07:00:00Z"))).toEqual([dec28, 317_000, 19]);
    expect(quote(null)).toEqual([dec28, 500_000, null]);
    expect(quote(d("2026-10-01T07:00:00Z"))).toEqual([dec28, 500_000, null]);
  });

  it("ikki oylik tarifda faqat birinchi davr qisman; boshqa turlarda ulush yo'q", () => {
    const share = periodShare(rule, now, d("2027-01-10T08:00:00Z"), null);
    expect(shareAmount(1_000_000, share, 60)).toBe(790_000);
    expect(periodShare(ROLLING_RULE, now, d("2027-01-10T08:00:00Z"), null)).toBeNull();
  });
});
