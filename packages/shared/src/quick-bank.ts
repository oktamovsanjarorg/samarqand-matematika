import { z } from "zod";
import type { QuickExpected, QuickKey, QuickSection, QuickType } from "./quick";
import type { QuestionType } from "./question";

/**
 * T-343: savollar bankidan tez test. Mavzu va qiyinlik bo'yicha N ta savol tasodifan olinadi, kalit
 * bankdagi to'g'ri javobdan tuziladi. Savol matni va variantlar testga nusxa bo'lib yoziladi (javobsiz).
 */
export const QUICK_BANK_MAX = 100;
/** Tez test variantlari a–f: ko'proq variantli savol olinmaydi */
const LETTERS = ["a", "b", "c", "d", "e", "f"] as const;
/** Tez testda tekshirsa bo'ladigan bank turlari (MULTIPLE, MATCHING, WRITTEN javob varaqasiga sig'maydi) */
export const QUICK_BANK_TYPES = [
  "SINGLE",
  "NUMERIC",
  "EXPRESSION",
] as const satisfies readonly QuestionType[];

export const quickFromBankInput = z.object({
  title: z.string().trim().min(2, "Nom kamida 2 belgi").max(120),
  topicIds: z.array(z.string().min(1).max(40)).min(1, "Kamida bitta mavzu tanlang").max(50),
  /** 1 oson, 2 o'rta, 3 qiyin; null = hammasi */
  difficulty: z.number().int().min(1).max(3).nullable().default(null),
  count: z
    .number()
    .int()
    .min(1, "Kamida 1 ta savol")
    .max(QUICK_BANK_MAX, `Koʻpi bilan ${QUICK_BANK_MAX} ta savol`),
});
export type QuickFromBankInput = z.infer<typeof quickFromBankInput>;

/** O'quvchiga ko'rinadigan savol: matn va variantlar (A, B, ... tartibida). To'g'ri javob yo'q (BR-QT01) */
export const quickBankQuestion = z.object({
  id: z.string(),
  text: z.string(),
  options: z.array(z.string()),
});
export type QuickBankQuestion = z.infer<typeof quickBankQuestion>;

/** Bankdagi yozuv (bazadan): content va answer Json */
export interface BankSource {
  id: string;
  type: QuestionType;
  text: string;
  content: unknown;
  answer: unknown;
}

interface BankItem {
  question: QuickBankQuestion;
  expected: QuickExpected;
  type: QuickType;
  options: number;
}

const optionsSchema = z.array(z.object({ id: z.string(), text: z.string() }));
const singleAnswer = z.object({ optionId: z.string() });
const valueAnswer = z.object({
  value: z.string().trim().min(1).max(100),
  tolerance: z.string().trim().min(1).max(100).optional(),
  manual: z.boolean().optional(),
});

function choiceItem(src: BankSource): BankItem | null {
  const opts = optionsSchema.safeParse((src.content as { options?: unknown } | null)?.options).data;
  const ans = singleAnswer.safeParse(src.answer).data;
  if (!opts || !ans || opts.length < 2 || opts.length > LETTERS.length) return null;
  const letter = LETTERS[opts.findIndex((o) => o.id === ans.optionId)];
  if (!letter) return null;
  return {
    question: { id: src.id, text: src.text, options: opts.map((o) => o.text) },
    expected: { t: "choice", v: [letter] },
    type: "choice",
    options: opts.length,
  };
}

/** Bank savoli → tez test savoli; tekshirib bo'lmaydigani (ustoz baholaydigan ifoda ham) null */
export function bankItem(src: BankSource): BankItem | null {
  if (src.type === "SINGLE") return choiceItem(src);
  if (src.type !== "NUMERIC" && src.type !== "EXPRESSION") return null;
  const a = valueAnswer.safeParse(src.answer).data;
  if (!a || a.manual) return null;
  const question = { id: src.id, text: src.text, options: [] };
  if (src.type === "EXPRESSION")
    return { question, expected: { t: "expression", v: a.value }, type: "expression", options: 4 };
  const expected: QuickExpected = a.tolerance
    ? { t: "numeric", v: a.value, tol: a.tolerance }
    : { t: "numeric", v: a.value };
  return { question, expected, type: "numeric", options: 4 };
}

const TYPE_ORDER: Record<QuickType, number> = { choice: 0, numeric: 1, expression: 2, text: 3 };
const sameSection = (a: BankItem, b: BankItem) => a.type === b.type && a.options === b.options;

export interface BankTest {
  questionCount: number;
  sections: QuickSection[];
  key: QuickKey;
  bank: QuickBankQuestion[];
}

/**
 * Tanlangan savollardan test: avval variantlilar (variantlar soni bo'yicha), keyin son, keyin ifoda —
 * shunda bo'limlar kam va javob varaqasi tartibli. Har to'g'ri javob 1 ball.
 */
export function buildBankTest(items: BankItem[]): BankTest {
  const sorted = items
    .map((it, i) => ({ it, i }))
    .sort((x, y) => TYPE_ORDER[x.it.type] - TYPE_ORDER[y.it.type] || x.it.options - y.it.options || x.i - y.i)
    .map((x) => x.it);
  const sections: QuickSection[] = [];
  sorted.forEach((it, i) => {
    const last = sections[sections.length - 1];
    const prev = sorted[i - 1];
    if (last && prev && sameSection(prev, it)) last.to = i + 1;
    else sections.push({ title: "", from: i + 1, to: i + 1, type: it.type, options: it.options, points: 1 });
  });
  return {
    questionCount: sorted.length,
    sections,
    key: sorted.map((it) => it.expected),
    bank: sorted.map((it) => it.question),
  };
}
