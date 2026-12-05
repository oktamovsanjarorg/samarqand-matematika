import { sectionScores, type AdminOfflineTestDetail, type CsvCell } from "@samarqand/shared";
import { csvPhone, downloadExcel } from "./download";

const MARK: Record<string, string> = { c: "+", w: "−" };
const round = (x: number) => Math.round(x * 10) / 10;

/**
 * Offline test natijalari jadvali (T-265): o'rin, ism, moslangan o'quvchi, to'g'ri/xato/bo'sh, foiz, ball,
 * daraja, har fan bo'limi (ball va to'g'ri/jami), keyin har savol (+ to'g'ri, − xato, bo'sh).
 */
export function offlineRows(t: AdminOfflineTestDetail): CsvCell[][] {
  const w = t.rasch.items.map((i) => i.w);
  const qs = Array.from({ length: t.questionCount }, (_, i) => `${i + 1}`);
  const head = [
    "Oʻrin",
    "Ism (fayldan)",
    "Oʻquvchi",
    "Telefon",
    "Toʻgʻri",
    "Xato",
    "Boʻsh",
    "Foiz",
    `Ball (${t.scaleMax} dan)`,
    "Daraja",
    ...t.sections.flatMap((s) => [`${s.title}: ball`, `${s.title}: toʻgʻri`]),
    ...qs,
  ];
  const body = t.rows.map((r) => [
    r.rank,
    r.name,
    r.userName,
    csvPhone(r.phone),
    r.correct,
    r.wrong,
    r.blank,
    round(r.percent),
    round(r.score),
    r.grade,
    ...sectionScores(t.sections, r.answers, r.score, w).flatMap((s) => [
      round(s.points),
      `${s.correct}/${s.max}`,
    ]),
    ...qs.map((_, i) => MARK[r.answers[i] ?? ""] ?? null),
  ]);
  return [head, ...body];
}

export const exportOffline = (t: AdminOfflineTestDetail) =>
  downloadExcel(`${t.title} ${t.date}`, offlineRows(t));
