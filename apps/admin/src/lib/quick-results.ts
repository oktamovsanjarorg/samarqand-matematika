import type { AdminQuickResultRow, QuickExpected, QuickItemStat } from "@samarqand/shared";

/** Tez test natijalari (T-340): saralash va matn ko'rinishi, sof funksiyalar */

export const fmtScore = (n: number | null) => (n === null ? "—" : String(n).replace(".", ","));

export function expectedText(k: QuickExpected | null): string {
  if (!k) return "—";
  switch (k.t) {
    case "void":
      return "bekor";
    case "choice":
      return k.v.join("/").toUpperCase();
    case "text":
      return k.v[0] ?? "—";
    default:
      return k.v;
  }
}

export type ResultSort = "score" | "name" | "group" | "time";

export const RESULT_SORTS: { id: ResultSort; label: string }[] = [
  { id: "score", label: "Ball" },
  { id: "name", label: "Ism" },
  { id: "group", label: "Guruh" },
  { id: "time", label: "Topshirish vaqti" },
];

const byName = (a: AdminQuickResultRow, b: AdminQuickResultRow) => a.name.localeCompare(b.name, "uz");
const byRank = (a: AdminQuickResultRow, b: AdminQuickResultRow) =>
  (a.rank ?? Infinity) - (b.rank ?? Infinity);
const byTime = (a: AdminQuickResultRow, b: AdminQuickResultRow) =>
  (a.submittedAt ?? "\uffff").localeCompare(b.submittedAt ?? "\uffff");

/** Ball: o'rin bo'yicha; guruh: guruh ichida o'rin; vaqt: birinchi topshirgan tepada. Jarayondagilar oxirida */
export function sortRows(rows: AdminQuickResultRow[], by: ResultSort): AdminQuickResultRow[] {
  const cmp =
    by === "name"
      ? byName
      : by === "time"
        ? byTime
        : by === "group"
          ? (a: AdminQuickResultRow, b: AdminQuickResultRow) =>
              (a.groupName ?? "\uffff").localeCompare(b.groupName ?? "\uffff", "uz") || byRank(a, b)
          : byRank;
  return [...rows].sort(cmp);
}

export type StatSort = "q" | "hard";

/** Statistika: savol tartibida yoki eng qiyinidan */
export function sortItems(items: QuickItemStat[], by: StatSort): QuickItemStat[] {
  return by === "q" ? items : [...items].sort((a, b) => a.correctPct - b.correctPct || a.q - b.q);
}
