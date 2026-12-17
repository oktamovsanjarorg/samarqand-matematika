import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../src/prisma/prisma.service";
import { hasPractice } from "../src/students/has-practice";

type Kind = "weeklyTest" | "mockTest" | "lesson" | "question" | "quickTest";

/** Bazasiz: e2e bazasi umumiy, "hech narsa nashr qilinmagan" holatini unda kafolatlab bo'lmaydi */
function db(filled: Kind[] = []) {
  const count = (k: Kind) => vi.fn().mockResolvedValue(filled.includes(k) ? 1 : 0);
  const fake = {
    weeklyTest: { count: count("weeklyTest") },
    mockTest: { count: count("mockTest") },
    lesson: { count: count("lesson") },
    question: { count: count("question") },
    quickTest: { count: count("quickTest") },
    studentProfile: { findUnique: vi.fn().mockResolvedValue({ groupId: "g1" }) },
  };
  return { fake, prisma: fake as unknown as PrismaService };
}

describe("hasPractice (R-02)", () => {
  it("hech narsa nashr qilinmagan bo'lsa false", async () => {
    expect(await hasPractice(db().prisma, { userId: "u", full: true })).toBe(false);
  });

  it("haftalik, mock, dars yoki mavzu savoli bo'lsa true", async () => {
    for (const k of ["weeklyTest", "mockTest", "lesson", "question"] as const)
      expect(await hasPractice(db([k]).prisma, { userId: "u" })).toBe(true);
  });

  it("BR-QT05: tez test faqat to'liq kirishli o'quvchiga va uning guruhiga", async () => {
    const locked = db(["quickTest"]);
    expect(await hasPractice(locked.prisma, { userId: "u", full: false })).toBe(false);
    const full = db(["quickTest"]);
    expect(await hasPractice(full.prisma, { userId: "u", full: true })).toBe(true);
    expect(full.fake.quickTest.count).toHaveBeenCalledWith({
      where: {
        publishedAt: { not: null },
        OR: [{ groupIds: { isEmpty: true } }, { groupIds: { has: "g1" } }],
      },
    });
  });
});
