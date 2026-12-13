import type { ChildDayMark, ChildPeriod, ChildProgress } from "@samarqand/shared";
import { describe, expect, it } from "vitest";
import { parentWeekCard, parentWeekText } from "../src/notify/parent-week";

const period = (start: string, o: Partial<ChildPeriod> = {}): ChildPeriod => ({
  start,
  tests: 0,
  averagePercent: null,
  attendance: { came: 0, late: 0, absent: 0 },
  homework: { done: 0, partial: 0, notDone: 0 },
  ...o,
});
const mark = (date: string, o: Partial<ChildDayMark> = {}): ChildDayMark => ({
  date,
  status: "PRESENT",
  homework: null,
  note: null,
  ...o,
});

/** Sanjar ko'rsatgan hisobot: 07.12–13.12, 3 darsdan 2 tasi, vazifa 1/2, testlar 56% */
const asadbek = (): ChildProgress => {
  const week = period("2026-12-07", {
    tests: 2,
    averagePercent: 56,
    attendance: { came: 2, late: 0, absent: 1 },
    homework: { done: 1, partial: 0, notDone: 1 },
  });
  return {
    weeks: [week],
    months: [{ ...week, start: "2026-12-01" }],
    total: { ...week, start: "2026-12-01" },
    history: [],
    days: [
      mark("2026-12-08", { homework: "NOT_DONE" }),
      mark("2026-12-10", { homework: "DONE" }),
      mark("2026-12-12", { status: "ABSENT" }),
    ],
    results: [],
  };
};

const text = (p: ChildProgress) => {
  const card = parentWeekCard("Ahmatov Asadbek", p);
  return card ? parentWeekText(card) : null;
};

describe("ota-onaga haftalik hisobot: oddiy tilda", () => {
  it("har mavzu bitta qisqa qator, kunlar to'liq nomi va sanasi bilan; oy bilan bir xil 'butun davr' yo'q", () => {
    expect(text(asadbek())).toBe(
      [
        "<b>Ahmatov Asadbek</b> bu hafta (7–13 dekabr):",
        "✅ <b>Darslar:</b> 3 ta darsdan 2 tasiga keldi. Shanba, 12-dekabr kelmadi.",
        "📝 <b>Uy vazifasi:</b> 2 ta vazifadan 1 tasini qildi. Seshanba, 8-dekabrdagi vazifa qilinmagan.",
        "📊 <b>Testlar:</b> 2 ta test, oʻrtacha natija 56%.",
        "Bu oy darslarning 67% iga keldi, vazifalarning 50% ini qildi, testlarda oʻrtacha 56%.",
      ].join("\n"),
    );
  });

  it("hamma darsga kelgan, vazifa va test yo'q: o'sha qatorlar tushib qoladi; oy almashgan hafta", () => {
    const week = period("2026-11-30", { attendance: { came: 2, late: 1, absent: 0 } });
    const p: ChildProgress = {
      weeks: [week],
      months: [period("2026-12-01", { attendance: { came: 1, late: 0, absent: 0 } })],
      total: period("2026-10-01", { attendance: { came: 9, late: 1, absent: 1 } }),
      history: [],
      days: [mark("2026-11-30", { status: "LATE" }), mark("2026-12-02")],
      results: [],
    };
    const t = text(p) ?? "";
    expect(t).toContain("bu hafta (30-noyabr – 6-dekabr):");
    expect(t).toContain(
      "✅ <b>Darslar:</b> Hamma darslarga keldi (2 ta). Dushanba, 30-noyabr kechikib keldi.",
    );
    expect(t).not.toContain("Uy vazifasi");
    expect(t).not.toContain("Testlar");
    expect(t).toContain("Bu oy darslarning 100% iga keldi.");
    // Oydan farq qiladi: boshidan beri ham, kasrsiz
    expect(t).toContain("Boshidan beri darslarning 90% iga keldi.");
    expect(t).not.toMatch(/\d+\/\d+/);
  });

  it("haftada yozuv bo'lmasa xabar yo'q", () => {
    const p = asadbek();
    expect(text({ ...p, days: [], results: [] })).toBeNull();
  });
});
