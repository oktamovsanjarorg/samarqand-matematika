import { promiseBroken, type PaymentStudentRow } from "@samarqand/shared";
import { overdueDays } from "./student-mark";

export interface DebtLine {
  tone: "bad" | "warn";
  text: string;
}

/** "2026-12-20" → "20.12" */
export const shortDate = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}`;

function promiseLine(day: string, broken: boolean, today: string): DebtLine {
  if (broken) return { tone: "bad", text: `Vaʼda muddati oʻtdi: ${shortDate(day)}` };
  if (day.startsWith(today)) return { tone: "warn", text: "Bugunga vaʼda bergan" };
  return { tone: "warn", text: `${shortDate(day)} gacha vaʼda berdi` };
}

/** R-08 (panel-10): qarzdor qatorining ikkinchi qatori: va'da bo'lsa u, aks holda necha kun o'tgani (BR-B10) */
export function debtLine(s: PaymentStudentRow, today: string, now = Date.now()): DebtLine {
  const promise = s.followUps.find((f) => f.kind === "PROMISE") ?? null;
  if (promise?.promisedAt) return promiseLine(promise.promisedAt, promiseBroken(promise, today), today);
  if (s.expiredAt) return { tone: "bad", text: `${overdueDays(s.expiredAt, now)} kun oʻtgan` };
  return { tone: "bad", text: "Toʻlov qilinmagan" };
}
