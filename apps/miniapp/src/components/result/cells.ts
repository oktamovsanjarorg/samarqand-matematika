import type { PanjaraCell } from "@samarqand/ui";
import type { AttemptResult, QuickState } from "@samarqand/shared";

/** Savol holati panjarada: to'g'ri to'la, xato bo'sh qizil, javobsiz yoki tekshirilmagan och kulrang */
export function itemCell(i: AttemptResult["items"][number], zeroPoints = false): PanjaraCell {
  if (i.result === "MANUAL" || i.response === null || i.response === undefined) return "none";
  return i.result === "CORRECT" && !zeroPoints ? "full" : "miss";
}

export const quickCell = (s: QuickState): PanjaraCell =>
  s === "correct" ? "full" : s === "wrong" ? "miss" : "none";

/** Offline javob satri: c to'g'ri, w xato, boshqasi bo'sh */
export const offlineCell = (c: string): PanjaraCell => (c === "c" ? "full" : c === "w" ? "miss" : "none");
