import { describe, expect, it } from "vitest";
import { overdueDays, studentMark } from "./student-mark";

const NOW = Date.parse("2026-12-17T10:00:00Z");
const ok = {
  blocked: false,
  acceptedAt: "2026-09-01T00:00:00Z",
  accessMode: "AUTO" as const,
  discount: null,
  paidUntil: "2027-01-01T00:00:00Z",
  expiredAt: null,
  linked: true,
  parentPhones: ["+998901112233"],
  parentsPending: 0,
  notedParentPhones: [],
  archived: null,
};
const mark = (p: Partial<Parameters<typeof studentMark>[0]>) => studentMark({ ...ok, ...p }, NOW)?.text;

describe("studentMark (R-08)", () => {
  it("hammasi joyida bo'lsa belgi yo'q", () => {
    expect(mark({})).toBeUndefined();
  });

  it("BR-A04: qarz kunlari yoki to'lov qilinmagan; bepul o'quvchida qarz yo'q", () => {
    expect(mark({ paidUntil: null, expiredAt: "2026-12-12T09:00:00Z" })).toBe("5 kun qarzdor");
    expect(mark({ paidUntil: null })).toBe("toʻlov qilinmagan");
    expect(mark({ paidUntil: null, accessMode: "FREE" })).toBe("bepul");
    expect(mark({ paidUntil: "2026-12-19T09:00:00Z" })).toBe("toʻlov 19.12 gacha");
    expect(overdueDays("2026-12-17T09:00:00Z", NOW)).toBe(1);
  });

  it("bitta eng muhimi ko'rsatiladi", () => {
    expect(mark({ blocked: true, paidUntil: null })).toBe("bloklangan");
    expect(mark({ paidUntil: null, linked: false })).toBe("botga kirmagan");
    expect(mark({ paidUntil: null, expiredAt: "2026-12-16T09:00:00Z", linked: false })).toBe("1 kun qarzdor");
    expect(mark({ linked: false, parentPhones: [] })).toBe("botga kirmagan");
    expect(mark({ parentPhones: [] })).toBe("ota-onasi ulanmagan");
    expect(mark({ parentPhones: [], parentsPending: 1 })).toBe("ota-ona kutilmoqda");
    expect(mark({ accessMode: "CLOSED" })).toBe("kirish yopiq");
    expect(mark({ acceptedAt: null })).toBe("qabul qilinmagan");
  });

  it("BR-B12: chegirma muammo bo'lmasa kichik belgi bo'lib chiqadi", () => {
    expect(mark({ discount: { pct: 20, uzs: null } })).toBe("−20%");
    expect(mark({ discount: { pct: null, uzs: 50_000 } })).toBe("−50 000 soʻm");
    expect(mark({ paidUntil: null, discount: { pct: 20, uzs: null } })).toBe("toʻlov qilinmagan");
  });

  it("BR-S14: arxivda qarz kunlari arxivlangan kuni to'xtaydi, qarzsizda «arxivda»", () => {
    const archived = { at: "2026-12-12T10:00:00Z", reason: "LEFT" as const, groupName: null };
    expect(mark({ archived, paidUntil: null, expiredAt: "2026-12-02T09:00:00Z" })).toBe("10 kun qarzdor");
    expect(mark({ archived, paidUntil: null })).toBe("arxivda");
    expect(mark({ archived })).toBe("arxivda");
  });
});
