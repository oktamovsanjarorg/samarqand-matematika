import {
  quickBankQuestion,
  quickExpected,
  quickSection,
  type QuickBankQuestion,
  type QuickKey,
  type QuickPolicy,
  type QuickSection,
  type QuickWindow,
} from "@samarqand/shared";
import { z } from "zod";

const sectionsSchema = z.array(quickSection);
const keySchema = z.array(quickExpected.nullable());

/** Bazadagi Json → tipli qiymat (noto'g'ri yozuv bo'lsa bo'sh) */
export const asSections = (v: unknown): QuickSection[] => sectionsSchema.safeParse(v).data ?? [];
export const asKey = (v: unknown, count: number): QuickKey => {
  const k = keySchema.safeParse(v).data ?? [];
  return Array.from({ length: count }, (_, i) => k[i] ?? null);
};
export const asBank = (v: unknown): QuickBankQuestion[] => z.array(quickBankQuestion).safeParse(v).data ?? [];
export const asAnswers = (v: unknown): Record<string, string> =>
  z.record(z.string(), z.string()).safeParse(v).data ?? {};

export interface WindowFacts {
  publishedAt: Date | null;
  opensAt: Date | null;
  closesAt: Date | null;
}

/** Test holati: qoralama, hali ochilmagan, ochiq, yopilgan (server vaqti bo'yicha) */
export function windowOf(t: WindowFacts, now: Date): QuickWindow {
  if (!t.publishedAt) return "draft";
  if (t.opensAt && now < t.opensAt) return "upcoming";
  if (t.closesAt && now >= t.closesAt) return "closed";
  return "open";
}

/** O'quvchi natijasini hozir ko'ra oladimi (BR-QT01): nashrdagi test va ustoz siyosati */
export function resultOpen(t: WindowFacts & { showResult: QuickPolicy }, now: Date): boolean {
  const window = windowOf(t, now);
  if (window === "draft") return false;
  return t.showResult === "NOW" || (t.showResult === "AFTER_CLOSE" && window === "closed");
}

/** Urinish muddati: boshlangandan durationMin va test yopilishidan qaysi biri oldin bo'lsa */
export function deadlineOf(start: Date, durationMin: number | null, closesAt: Date | null): Date | null {
  const byDuration = durationMin ? new Date(start.getTime() + durationMin * 60_000) : null;
  if (byDuration && closesAt) return byDuration < closesAt ? byDuration : closesAt;
  return byDuration ?? closesAt;
}

export const keyMissing = (key: QuickKey) => key.filter((k) => k === null).length;
export const iso = (d: Date | null) => (d ? d.toISOString() : null);
