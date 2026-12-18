import type { AdminStudentCard, StudentOfflineDetail, WeeklyStudentResult } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { studentDetailRows } from "./results-detail";

const card = {
  weekly: [
    {
      id: "w1",
      title: "1-hafta",
      closesAt: "2026-12-05T10:00:00Z",
      total: 2,
      submitted: true,
      score: 1,
      place: 2,
      participants: 30,
    },
  ],
  mocks: [],
  offline: [
    {
      id: "o1",
      title: "Katta guruh",
      date: "2026-12-13",
      questionCount: 3,
      correct: 2,
      percent: 66,
      score: 42,
      scaleMax: 75,
      grade: "B",
      place: 13,
      participants: 52,
    },
  ],
} as unknown as AdminStudentCard;

const weekly = {
  testId: "w1",
  title: "1-hafta",
  closesAt: "2026-12-05T10:00:00Z",
  submitted: true,
  score: 1,
  total: 2,
  items: [
    {
      order: 0,
      question: { type: "NUMERIC", text: "2+2", options: [] },
      response: { value: "4" },
      correctAnswer: { value: "4" },
      points: 1,
      blank: false,
      note: null,
      photos: ["p1", "p2"],
    },
    {
      order: 1,
      question: { type: "NUMERIC", text: "3+3", options: [] },
      response: null,
      correctAnswer: { value: "6" },
      points: 0,
      blank: true,
      note: null,
      photos: [],
    },
  ],
} as unknown as WeeklyStudentResult;

const offline = {
  id: "o1",
  title: "Katta guruh",
  date: "2026-12-13",
  correct: 2,
  wrong: 1,
  blank: 0,
  score: 42,
  scaleMax: 75,
  grade: "B",
  place: 13,
  participants: 52,
  answers: "cwc",
  points: [20, 0, 22],
  sections: [{ title: "Algebra", correct: 2, max: 3, points: 42, percent: 66 }],
} as unknown as StudentOfflineDetail;

describe("T-1218: karta natijalari batafsil yuklash", () => {
  it("har test: jami, bo'lim va har savol (javob, to'g'ri javob, ✔/✖, ball)", () => {
    const rows = studentDetailRows(card, { weekly: [weekly], offline: [offline] });
    expect(rows[0]).toHaveLength(9);
    expect(rows.every((r) => r.length === 9)).toBe(true);
    const body = rows.slice(1);
    expect(body[0]).toEqual(["Haftalik", "1-hafta", "05.12.2026", "2/30", "Jami", null, null, null, "1/2"]);
    expect(body[1]?.slice(4)).toEqual(["1-savol (yechim rasmi: 2 ta)", "4", "4", "✔", 1]);
    expect(body[2]?.slice(4, 8)).toEqual(["2-savol", null, "6", "–"]);
    expect(body[3]?.slice(0, 5)).toEqual(["Offline", "Katta guruh", "13.12.2026", "13/52", "Jami"]);
    expect(body[4]?.slice(4)).toEqual(["Boʻlim: Algebra", null, null, "2/3", 42]);
    expect(body.slice(5).map((r) => r.slice(4))).toEqual([
      ["1-savol", null, null, "✔", 20],
      ["2-savol", null, null, "✖", 0],
      ["3-savol", null, null, "✔", 22],
    ]);
  });

  it("batafsil olinmagan test qisqa qator bo'lib qoladi", () => {
    const rows = studentDetailRows(card, { weekly: [], offline: [] });
    expect(rows.slice(1).map((r) => [r[0], r[4], r[8]])).toEqual([
      ["Haftalik", "Jami", "1/2"],
      ["Offline", "Jami", "42/75 · 66% · B"],
    ]);
  });
});
