import { sectionScores, type AdminOfflineTestDetail, type CsvCell } from "@samarqand/shared";
import { csvPhone, downloadTable, type ExportFormat } from "./download";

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

const fmt = (x: number) => String(round(x)).replace(".", ",");

/** T-286: hisobot tepasidagi qatorlar: nom, sana va guruh, umumiy ko'rsatkichlar */
export function offlineIntro(t: AdminOfflineTestDetail): string[] {
  const n = t.rows.length;
  const correct = n ? t.rows.reduce((a, r) => a + r.correct, 0) / n : 0;
  return [
    t.title,
    [t.date.split("-").reverse().join("."), t.groupName, `${t.questionCount} ta savol`, `${n} ta qatnashchi`]
      .filter(Boolean)
      .join(" · "),
    n
      ? `Oʻrtacha: ${fmt(t.avgScore ?? 0)} ball (${t.scaleMax} dan, ${t.scoring === "PLAIN" ? "oddiy" : "Rasch"}) · ${fmt(correct)} ta toʻgʻri · ${fmt(t.avgPercent ?? 0)}%`
      : "Natija yoʻq",
  ];
}

/**
 * T-389: PDF uchun qisqa jadval (chop etish sahifasidagi ustunlar): o'rin, ism, to'g'ri/xato/bo'sh, foiz, ball,
 * daraja, har fan bo'limida to'g'ri/jami. Har savol ustuni qog'ozga sig'maydi, u Excel'da
 */
export function offlinePdfRows(t: AdminOfflineTestDetail): CsvCell[][] {
  const w = t.rasch.items.map((i) => i.w);
  const head = [
    "№",
    "Ism",
    "Toʻgʻri",
    "Xato",
    "Boʻsh",
    "Foiz",
    "Ball",
    "Daraja",
    ...t.sections.map((s) => s.title),
  ];
  const body = t.rows.map((r) => [
    r.rank,
    r.userName ?? r.name,
    r.correct,
    r.wrong,
    r.blank,
    `${fmt(r.percent)}%`,
    round(r.score),
    r.grade,
    ...sectionScores(t.sections, r.answers, r.score, w).map((s) => `${s.correct}/${s.max}`),
  ]);
  return [head, ...body];
}

export const exportOffline = (t: AdminOfflineTestDetail, format: ExportFormat = "xlsx") =>
  downloadTable(
    format,
    `${t.title} ${t.date}`,
    format === "pdf" ? offlinePdfRows(t) : offlineRows(t),
    offlineIntro(t),
  );
