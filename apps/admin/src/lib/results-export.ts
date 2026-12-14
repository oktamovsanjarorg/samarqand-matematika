import type { AdminQuickResultRow, AdminStudentCard, CsvCell, OfflineRankingRow } from "@samarqand/shared";
import { csvTime } from "./download";

const round = (x: number) => Math.round(x * 10) / 10;
const day = (iso: string) => iso.slice(0, 10).split("-").reverse().join(".");

/** T-389: tez test natijalari (topshirmagan: "jarayonda") */
export function quickRows(rows: readonly AdminQuickResultRow[]): CsvCell[][] {
  return [
    ["#", "Oʻquvchi", "Guruh", "Toʻgʻri", "Xato", "Boʻsh", "Ball", "Topshirgan"],
    ...rows.map((r) => [
      r.rank,
      r.name,
      r.groupName,
      r.correct,
      r.wrong,
      r.blank,
      r.submittedAt ? r.score : null,
      csvTime(r.submittedAt) ?? "jarayonda",
    ]),
  ];
}

/** T-389: offline testlar reytingi (foizda) */
export function rankingRows(rows: readonly OfflineRankingRow[]): CsvCell[][] {
  return [
    ["#", "Oʻquvchi", "Guruh", "Testlar", "Oʻrtacha %", "Eng yaxshi %", "Oxirgi %"],
    ...rows.map((r, i) => [
      i + 1,
      r.name,
      r.groupName,
      r.tests,
      round(r.avgResult),
      round(r.bestResult),
      round(r.lastResult),
    ]),
  ];
}

/** T-389: bitta o'quvchining barcha natijalari: haftalik, mock, offline */
export function studentResultRows(c: AdminStudentCard): CsvCell[][] {
  return [
    ["Tur", "Test", "Sana", "Natija", "Oʻrin"],
    ...c.weekly.map((w) => [
      "Haftalik",
      w.title,
      day(w.closesAt),
      w.submitted ? `${w.score}/${w.total}` : "topshirmagan",
      w.place ? `${w.place}/${w.participants}` : null,
    ]),
    ...c.mocks.map((m) => [
      "Mock",
      m.title,
      day(m.closesAt),
      `${m.scaled}/${m.scaleMax}${m.grade ? ` · ${m.grade}` : ""}`,
      null,
    ]),
    ...c.offline.map((o) => [
      "Offline",
      o.title,
      day(o.date),
      `${round(o.score)}/${o.scaleMax} · ${round(o.percent)}%${o.grade ? ` · ${o.grade}` : ""}`,
      `${o.place}/${o.participants}`,
    ]),
  ];
}
