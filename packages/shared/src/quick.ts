import { z } from "zod";

/**
 * Tez test (8-bosqich, docs/13-quick-test-plan.md): ustoz test faylini (sahifa rasmlari) biriktiradi va faqat
 * javoblar kalitini yozadi; o'quvchi javob varaqasini to'ldiradi. Savol matni saqlanmaydi.
 */
export const QUICK_MAX_QUESTIONS = 200;
export const QUICK_TYPES = ["choice", "numeric", "expression", "text"] as const;
export type QuickType = (typeof QUICK_TYPES)[number];

/** Natija va javoblarni ko'rsatish siyosati */
export const QUICK_POLICIES = ["NOW", "AFTER_CLOSE", "NEVER"] as const;
export type QuickPolicy = (typeof QUICK_POLICIES)[number];

export const QUICK_TYPE_LABELS: Record<QuickType, string> = {
  choice: "Variantli (A, B, C, D)",
  numeric: "Son javob",
  expression: "Ifoda javob",
  text: "Soʻz javob",
};

/** Bo'lim: savollar oralig'i, javob turi, variantlar soni, har to'g'ri javob bali */
export const quickSection = z.object({
  title: z.string().trim().max(60).default(""),
  from: z.number().int().min(1),
  to: z.number().int().min(1),
  type: z.enum(QUICK_TYPES),
  options: z.number().int().min(2).max(6).default(4),
  points: z.number().positive().max(100).default(1),
});
export type QuickSection = z.infer<typeof quickSection>;

/** Bo'limlar 1..N ni bo'shliqsiz va ustma-ust tushmasdan qoplaydi */
export function sectionsError(sections: QuickSection[], count: number): string | null {
  let next = 1;
  for (const s of sections) {
    if (s.from !== next) return `${next}-savol boʻlimga kirmagan`;
    if (s.to < s.from) return `Boʻlim ${s.from}–${s.to}: oxiri boshidan kichik`;
    next = s.to + 1;
  }
  return next === count + 1 ? null : `Boʻlimlar ${next - 1} ta savolni qoplaydi, savollar soni ${count} ta`;
}

export const defaultSections = (count: number): QuickSection[] => [
  { title: "", from: 1, to: count, type: "choice", options: 4, points: 1 },
];

export const sectionOf = (sections: QuickSection[], q: number) =>
  sections.find((s) => q >= s.from && q <= s.to) ?? null;

const answerText = z.string().trim().min(1).max(100);
/** Kalitdagi bitta savol. choice: bir nechta harf = bahsli savol, istalgani qabul (utest `any`) */
export const quickExpected = z.discriminatedUnion("t", [
  z.object({
    t: z.literal("choice"),
    v: z
      .array(z.string().regex(/^[a-f]$/))
      .min(1)
      .max(6),
  }),
  z.object({ t: z.literal("numeric"), v: answerText, tol: answerText.optional() }),
  z.object({ t: z.literal("expression"), v: answerText }),
  z.object({ t: z.literal("text"), v: z.array(answerText).min(1).max(10) }),
  /** Bekor qilingan savol: hammaga to'liq ball (BR-QT04) */
  z.object({ t: z.literal("void") }),
]);
export type QuickExpected = z.infer<typeof quickExpected>;

/** Kalit: savol raqami - 1 indeksda; null = hali yozilmagan */
export const quickKeyBody = z.object({
  key: z.array(quickExpected.nullable()).max(QUICK_MAX_QUESTIONS),
});
export type QuickKey = (QuickExpected | null)[];

const isoDate = z.string().datetime({ offset: true }).nullable().default(null);

export const quickTestInput = z
  .object({
    title: z.string().trim().min(2, "Nom kamida 2 belgi").max(120),
    questionCount: z.number().int().min(1).max(QUICK_MAX_QUESTIONS),
    sections: z.array(quickSection).min(1).max(20),
    groupIds: z.array(z.string().min(1).max(40)).max(30).default([]),
    opensAt: isoDate,
    closesAt: isoDate,
    /** Har o'quvchiga boshlagandan keyin vaqt (daqiqa); null = cheklovsiz */
    durationMin: z.number().int().min(1).max(600).nullable().default(null),
    showResult: z.enum(QUICK_POLICIES).default("NOW"),
    showAnswers: z.enum(QUICK_POLICIES).default("AFTER_CLOSE"),
    /** T-404: qoralama rasmini yuklash majburiy (topshirishdan oldin kamida 1 rasm) */
    draftRequired: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    const err = sectionsError(v.sections, v.questionCount);
    if (err) ctx.addIssue({ code: "custom", path: ["sections"], message: err });
    if (v.opensAt && v.closesAt && v.closesAt <= v.opensAt)
      ctx.addIssue({
        code: "custom",
        path: ["closesAt"],
        message: "Tugash vaqti boshlanishdan keyin boʻlsin",
      });
  });
export type QuickTestInput = z.infer<typeof quickTestInput>;

/** O'quvchi javobi: variant harfi yoki yozilgan javob; null = o'chirish */
export const quickAnswerBody = z.object({ value: z.string().trim().max(100).nullable() });

export type QuickState = "correct" | "wrong" | "blank" | "void";

export interface QuickSectionScore {
  title: string;
  correct: number;
  total: number;
  score: number;
  max: number;
}

export interface QuickGrade {
  states: QuickState[];
  correct: number;
  wrong: number;
  blank: number;
  score: number;
  maxScore: number;
  percent: number;
  sections: QuickSectionScore[];
}
