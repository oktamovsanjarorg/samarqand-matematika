import { describe, expect, it } from "vitest";
import { periodFor, ROLLING_RULE, type BillingRule } from "../src/billing/billing-period";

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
