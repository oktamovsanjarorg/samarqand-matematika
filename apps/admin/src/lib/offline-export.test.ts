import type { AdminOfflineTestDetail } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { offlineRows } from "./offline-export";

const row = (rank: number, name: string, answers: string, score: number) => ({
  id: name,
  rank,
  line: rank,
  name,
  phone: rank === 1 ? "998901234567" : null,
  userId: rank === 1 ? "u1" : null,
  userName: rank === 1 ? "Aziz Karimov" : null,
  answers,
  correct: [...answers].filter((a) => a === "c").length,
  wrong: [...answers].filter((a) => a === "w").length,
  blank: [...answers].filter((a) => a === "b").length,
  percent: 66.666,
  score,
  grade: rank === 1 ? "A" : null,
  notifiedAt: null,
});

const test = {
  title: "Mock 7",
  date: "2026-12-01",
  questionCount: 3,
  scaleMax: 75,
  sections: [{ title: "Algebra", questions: [1, 2] }],
  rasch: { calibrated: false, n: 2, items: [1, 2, 3].map((q) => ({ q, b: 0, w: 1, correctPct: 50 })) },
  rows: [row(1, "Aziz", "ccw", 50), row(2, "Botir", "cbw", 25)],
} as unknown as AdminOfflineTestDetail;

describe("offline natijalar Excel'i (T-265)", () => {
  it("sarlavha: asosiy ustunlar, har fan bo'limi va har savol", () => {
    const [head] = offlineRows(test);
    expect(head).toEqual([
      "Oʻrin",
      "Ism (fayldan)",
      "Oʻquvchi",
      "Telefon",
      "Toʻgʻri",
      "Xato",
      "Boʻsh",
      "Foiz",
      "Ball (75 dan)",
      "Daraja",
      "Algebra: ball",
      "Algebra: toʻgʻri",
      "1",
      "2",
      "3",
    ]);
  });

  it("qator: o'rin tartibida, foiz va ball yaxlitlangan, bo'lim bali, savol belgilari", () => {
    const [, a, b] = offlineRows(test);
    expect(a).toEqual([
      1,
      "Aziz",
      "Aziz Karimov",
      "998 90 123 45 67",
      2,
      1,
      0,
      66.7,
      50,
      "A",
      50,
      "2/2",
      "+",
      "+",
      "−",
    ]);
    expect(b?.slice(10)).toEqual([25, "1/2", "+", null, "−"]);
  });
});
