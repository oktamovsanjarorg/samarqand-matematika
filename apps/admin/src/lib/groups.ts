export { ATTENDANCE_LABELS } from "@samarqand/shared";
import type { AdminGroupDetail, AdminGroupRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

export const useGroups = () =>
  useQuery({ queryKey: ["groups"], queryFn: () => api.get<AdminGroupRow[]>("/admin/groups") });

/** T-296: tanlovlar uchun faqat faol (tugatilmagan) guruhlar */
export const activeGroups = (groups: AdminGroupRow[] | undefined) => (groups ?? []).filter((g) => g.isActive);

export const useGroup = (id: string) =>
  useQuery({ queryKey: ["groups", id], queryFn: () => api.get<AdminGroupDetail>(`/admin/groups/${id}`) });

/** Toshkent bo'yicha bugungi sana "YYYY-MM-DD" */
export const tashkentToday = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(now);

const USAGE_KEY = "groups.usage";

/** T-297: qaysi guruh necha marta tanlangan (shu brauzerda) */
export function readGroupUsage(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(USAGE_KEY) ?? "{}");
    return v && typeof v === "object" ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function bumpGroupUsage(id: string): void {
  const u = readGroupUsage();
  u[id] = (u[id] ?? 0) + 1;
  localStorage.setItem(USAGE_KEY, JSON.stringify(u));
}

/** T-297: ko'p tanlangan guruh oldinda; teng bo'lsa asl tartib (nom bo'yicha) saqlanadi */
export const byUsage = <T extends { id: string }>(groups: T[], usage: Record<string, number>): T[] =>
  groups
    .map((g, i) => ({ g, i, n: usage[g.id] ?? 0 }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map((x) => x.g);
