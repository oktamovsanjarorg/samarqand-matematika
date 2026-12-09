import type { QuickSection } from "@samarqand/shared";

/** Javob varaqasi uchun sof yordamchilar (T-338) */
export const LETTERS = ["a", "b", "c", "d", "e", "f"];

/** Savollar ro'yxati bo'limlari bilan: [{q, section}] */
export function questionsOf(sections: QuickSection[]): { q: number; s: QuickSection }[] {
  return sections.flatMap((s) => Array.from({ length: s.to - s.from + 1 }, (_, i) => ({ q: s.from + i, s })));
}

/** Tez kiritish: keyingi javobsiz variantli savol (oxiriga yetsa boshidan) */
export function nextBlank(
  list: { q: number; s: QuickSection }[],
  answers: Record<string, string>,
  from: number,
) {
  const choice = list.filter((x) => x.s.type === "choice");
  const after = choice.find((x) => x.q > from && !answers[String(x.q)]);
  return (after ?? choice.find((x) => !answers[String(x.q)]))?.q ?? null;
}
