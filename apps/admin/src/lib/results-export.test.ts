import type { AdminQuickResultRow, AdminStudentCard, OfflineRankingRow } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { quickRows, rankingRows, studentResultRows } from "./results-export";

describe("T-389 natija jadvallari (Excel va PDF uchun)", () => {
  it("tez test: topshirmagan qatorda ball bo'sh, 'jarayonda'", () => {
    const row = (o: Partial<AdminQuickResultRow>): AdminQuickResultRow => ({
      attemptId: "a",
      userId: "u",
      name: "Aziz",
      groupName: null,
      submittedAt: null,
      score: null,
      maxScore: 10,
      correct: 0,
      wrong: 0,
      blank: 10,
      rank: null,
      ...o,
    });
    const rows = quickRows([
      row({
        rank: 1,
        score: 8,
        correct: 8,
        blank: 2,
        submittedAt: "2026-12-13T05:00:00Z",
        groupName: "Atom",
      }),
      row({}),
    ]);
    expect(rows[0]).toEqual(["#", "Oʻquvchi", "Guruh", "Toʻgʻri", "Xato", "Boʻsh", "Ball", "Topshirgan"]);
    expect(rows[1]).toEqual([1, "Aziz", "Atom", 8, 0, 2, 8, "2026-12-13 10:00"]);
    expect(rows[2]).toEqual([null, "Aziz", null, 0, 0, 10, null, "jarayonda"]);
  });

  it("reyting: tartib raqami va foizlar bir xonagacha", () => {
    const r: OfflineRankingRow = {
      userId: "u",
      name: "Lola",
      groupName: "Maydacha",
      tests: 3,
      avgResult: 71.234,
      bestResult: 90,
      lastResult: 66.66,
    };
    expect(rankingRows([r])[1]).toEqual([1, "Lola", "Maydacha", 3, 71.2, 90, 66.7]);
  });

  it("o'quvchi kartasi: haftalik, mock va offline bitta jadvalda", () => {
    const c = {
      weekly: [
        {
          id: "w",
          title: "1-hafta",
          closesAt: "2026-12-05T10:00:00Z",
          total: 20,
          submitted: true,
          score: 15,
          place: 2,
          participants: 30,
        },
        {
          id: "w2",
          title: "2-hafta",
          closesAt: "2026-12-12T10:00:00Z",
          total: 20,
          submitted: false,
          score: 0,
          place: null,
          participants: 28,
        },
      ],
      mocks: [
        {
          id: "m",
          title: "Mock 7",
          closesAt: "2026-12-01T10:00:00Z",
          scaled: 64,
          scaleMax: 75,
          grade: "B",
          approx: false,
        },
      ],
      offline: [
        {
          id: "o",
          title: "Algebraik kasr",
          date: "2026-12-13",
          questionCount: 30,
          correct: 24,
          percent: 80,
          score: 61.25,
          scaleMax: 75,
          grade: "A",
          place: 3,
          participants: 32,
        },
      ],
    } as unknown as AdminStudentCard;
    expect(studentResultRows(c).slice(1)).toEqual([
      ["Haftalik", "1-hafta", "05.12.2026", "15/20", "2/30"],
      ["Haftalik", "2-hafta", "12.12.2026", "topshirmagan", null],
      ["Mock", "Mock 7", "01.12.2026", "64/75 · B", null],
      ["Offline", "Algebraik kasr", "13.12.2026", "61.3/75 · 80% · A", "3/32"],
    ]);
  });
});
