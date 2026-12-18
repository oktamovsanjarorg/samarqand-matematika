import type { AdminOfflineTestDetail } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { dropEmptyColumns, legendLines, offlineReport } from "./offline-report";

const row = (rank: number, answers: string, score: number, grade: string | null) => ({
  id: String(rank),
  rank,
  line: rank,
  name: `O'quvchi ${rank}`,
  phone: null,
  userId: null,
  userName: null,
  answers,
  correct: [...answers].filter((a) => a === "c").length,
  wrong: [...answers].filter((a) => a === "w").length,
  blank: [...answers].filter((a) => a === "b").length,
  percent: 66.7,
  score,
  grade,
  notifiedAt: null,
});

const make = (scoring: "PLAIN" | "RASCH", rows: ReturnType<typeof row>[]) =>
  ({
    title: "Test",
    date: "2026-12-13",
    groupName: "Katta",
    questionCount: 3,
    scaleMax: 75,
    scoring,
    avgScore: 2,
    avgPercent: 66.7,
    sections: [{ title: "Moslashtirish", questions: [3] }],
    rasch: { calibrated: false, n: 2, items: [1, 2, 3].map((q) => ({ q, b: 0, w: 1, correctPct: 50 })) },
    rows,
  }) as unknown as AdminOfflineTestDetail;

describe("offline PDF hisoboti: bo'sh ustunlar va izoh", () => {
  it("oddiy hisob: Ball (= to'g'ri) va bo'sh Daraja yashiriladi, izohda sababi yoziladi", () => {
    const r = offlineReport(make("PLAIN", [row(1, "ccw", 2, null), row(2, "cwb", 1, null)]));
    expect(r.head).toEqual(["№", "Ism", "Toʻgʻri", "Xato", "Boʻsh", "Foiz", "Moslashtirish"]);
    expect(r.group).toEqual({ label: "Boʻlimlar: toʻgʻri / jami", from: 6, count: 1 });
    expect(legendLines(r).join("\n")).toContain("ball = Toʻgʻri");
    expect(legendLines(r).join("\n")).toContain("daraja berilmaydi");
    expect(legendLines(r).join("\n")).toContain("BR-M03");
  });

  it("Rasch: Ball va daraja ko'rinadi, daraja yo'q qatnashchida «—»", () => {
    const r = offlineReport(make("RASCH", [row(1, "ccw", 50, "A"), row(2, "cwb", 25, null)]));
    expect(r.head).toContain("Ball");
    expect(r.head).toContain("Daraja");
    expect(r.rows[1]?.cells[7]).toBe("—");
    expect(r.cards[0]?.sub).toBe("75 dan");
  });

  it("dropEmptyColumns: faqat hamma katagi bo'sh ustun olib tashlanadi", () => {
    expect(
      dropEmptyColumns([
        ["a", "b", "c"],
        [1, null, 0],
        [2, "", 0],
      ]),
    ).toEqual([
      ["a", "c"],
      [1, 0],
      [2, 0],
    ]);
  });
});
