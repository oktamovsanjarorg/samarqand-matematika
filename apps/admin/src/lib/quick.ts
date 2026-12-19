import {
  defaultSections,
  quickTestInput,
  type AdminQuickTestDetail,
  type QuickSection,
  type QuickTestInput,
  type QuickWindow,
} from "@samarqand/shared";
import { fromLocalInput, toLocalInput } from "./weekly";

/** Forma holati: sanalar `datetime-local` ko'rinishida (Toshkent vaqti) */
export interface QuickDraft extends Omit<QuickTestInput, "opensAt" | "closesAt"> {
  opens: string;
  closes: string;
}

export function emptyDraft(): QuickDraft {
  return {
    title: "",
    questionCount: 30,
    sections: defaultSections(30),
    groupIds: [],
    opens: "",
    closes: "",
    durationMin: null,
    showResult: "NOW",
    showAnswers: "AFTER_CLOSE",
    draftRequired: false,
  };
}

export function draftOf(t: AdminQuickTestDetail): QuickDraft {
  return {
    title: t.title,
    questionCount: t.questionCount,
    sections: t.sections,
    groupIds: t.groupIds,
    opens: t.opensAt ? toLocalInput(t.opensAt) : "",
    closes: t.closesAt ? toLocalInput(t.closesAt) : "",
    durationMin: t.durationMin,
    showResult: t.showResult,
    showAnswers: t.showAnswers,
    draftRequired: t.draftRequired,
  };
}

/** Brauzerda tekshiruv; xato bo'lsa birinchi xabar */
export function bodyOf(d: QuickDraft): { body: QuickTestInput } | { error: string } {
  const { opens, closes, ...rest } = d;
  const parsed = quickTestInput.safeParse({
    ...rest,
    opensAt: opens ? fromLocalInput(opens) : null,
    closesAt: closes ? fromLocalInput(closes) : null,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Maʼlumot notoʻgʻri" };
  if (parsed.data.showResult === "AFTER_CLOSE" && !parsed.data.closesAt)
    return { error: "«Test yopilgach» uchun yopilish vaqtini belgilang" };
  return { body: parsed.data };
}

/**
 * Savollar soni o'zgarganda bo'limlar moslanadi: oxirgi bo'lim cho'ziladi yoki qisqaradi,
 * sig'masa oxirgi bo'limlar tushib qoladi (utest: bo'lim questionCount ga cho'ziladi)
 */
export function resize(sections: QuickSection[], count: number): QuickSection[] {
  const kept = sections.filter((s) => s.from <= count);
  if (!kept.length) return defaultSections(count);
  return kept.map((s, i) => (i === kept.length - 1 ? { ...s, to: count } : s));
}

/** Bo'limni ikkiga bo'lish: oxirgi bo'limdan "n ta savol" yangi turdagi bo'lim bo'lib ajraladi */
export function splitLast(sections: QuickSection[], n: number, type: QuickSection["type"]): QuickSection[] {
  const last = sections[sections.length - 1];
  if (!last || last.to - last.from + 1 <= n) return sections;
  const cut = last.to - n;
  return [
    ...sections.slice(0, -1),
    { ...last, to: cut },
    { title: "", from: cut + 1, to: last.to, type, options: 4, points: last.points },
  ];
}

/** Bo'limni olib tashlash: savollari oldingi bo'limga qo'shiladi */
export function mergeInto(sections: QuickSection[], i: number): QuickSection[] {
  if (i === 0 || !sections[i]) return sections;
  const prev = sections[i - 1] as QuickSection;
  const cur = sections[i] as QuickSection;
  return [...sections.slice(0, i - 1), { ...prev, to: cur.to }, ...sections.slice(i + 1)];
}

export const WINDOW_LABELS: Record<QuickWindow, string> = {
  draft: "Qoralama",
  upcoming: "Ochilmagan",
  open: "Ochiq",
  closed: "Yopilgan",
};
