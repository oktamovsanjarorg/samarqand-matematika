import { sectionScores, type AdminOfflineTestDetail, type CsvCell } from "@samarqand/shared";
import { dropEmptyColumns, legendLines, offlineReport } from "./offline-report";
import { csvPhone, downloadTable, safeName, type ExportFormat } from "./download";
import { saveAndSend } from "./send-file";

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
  return dropEmptyColumns([head, ...body]);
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
 * Excel: tepada nom, xulosa va izoh (har ustun nimani anglatadi), keyin jadval; bo'sh ustunlar yashiriladi.
 * PDF: yangi dizayn (offline-pdf.ts), brauzerda yasaladi
 */
export function exportOffline(t: AdminOfflineTestDetail, format: ExportFormat = "xlsx") {
  const name = `${t.title} ${t.date}`;
  if (format === "pdf") {
    void import("./offline-pdf").then(async ({ offlinePdf }) => {
      saveAndSend(await offlinePdf(offlineReport(t)), `${safeName(name)}.pdf`);
    });
    return;
  }
  downloadTable(format, name, offlineRows(t), [...offlineIntro(t), "", ...legendLines(offlineReport(t))]);
}
