import type { AdminStudentRow } from "@samarqand/shared";

/** T-387: bot foydalanuvchilari ichida kimlar ko'rinadi */
export type Who = "all" | "students" | "parents";

export function parseWho(v: string | null): Who {
  return v === "students" || v === "parents" ? v : "all";
}

export function byWho(rows: AdminStudentRow[], who: Who): AdminStudentRow[] {
  if (who === "all") return rows;
  const role = who === "parents" ? "PARENT" : "STUDENT";
  return rows.filter((r) => r.role === role);
}

export function countWho(rows: AdminStudentRow[]): { students: number; parents: number } {
  const parents = rows.filter((r) => r.role === "PARENT").length;
  return { students: rows.length - parents, parents };
}
