import { z } from "zod";
import { QUICK_MAX_QUESTIONS, type QuickKey, type QuickSection } from "./quick";
import { parseChoiceKey, rangeText } from "./quick-key";
import { telegramProfileSchema } from "./telegram-profile";

/**
 * T-342: xodim botga test faylini (rasm) yoki kalitni yuboradi, bot "Qaysi testga biriktiray?" deb
 * so'nggi tez testlarni tugma qilib chiqaradi (utest `04 §6`).
 */

/** Kalit deb olinadigan eng kam javob soni: "abba" kabi qisqa so'z kalit emas */
export const KEY_MIN_ANSWERS = 5;
const KEY_CHARS = /^[\s\d,;.:)\-–_|/a-fа-е]+$/iu;
const LETTER = /[a-fа-е]/giu;

/** Matn kalitga o'xshaydimi: faqat a–f (kirill а–е), raqam, ajratuvchi va kamida 5 ta harf */
export function looksLikeKey(text: string): boolean {
  const t = text.normalize("NFKC").trim();
  return t.length <= 2000 && KEY_CHARS.test(t) && keyAnswerCount(t) >= KEY_MIN_ANSWERS;
}

/** Kalitdagi javoblar soni (harflar): ro'yxatda savollar soni mos testlar birinchi turadi */
export const keyAnswerCount = (text: string) => text.normalize("NFKC").match(LETTER)?.length ?? 0;

export interface BotKeyResult {
  /** null: xato bor, kalit saqlanmaydi (BR-QT06) */
  key: QuickKey | null;
  errors: string[];
}

/**
 * Botdan kelgan kalit matni → testning kaliti. Faqat hamma bo'limi variantli testga (son va ifoda javoblari
 * panelda yoziladi). Avval bekor qilingan (void) savol bekorligicha qoladi.
 */
export function botKeyFor(
  text: string,
  t: { questionCount: number; sections: QuickSection[]; prev: QuickKey },
): BotKeyResult {
  if (t.sections.some((s) => s.type !== "choice"))
    return { key: null, errors: ["Bu testda son yoki ifoda javobli savollar bor: kalitni panelda yozing"] };
  const parsed = parseChoiceKey(text, t.questionCount, 6);
  const outside = parsed.letters.flatMap((l, i) => {
    const s = t.sections.find((x) => i + 1 >= x.from && i + 1 <= x.to);
    return l && s && "abcdef".indexOf(l) >= s.options ? [i + 1] : [];
  });
  const errors = [...parsed.errors];
  if (outside.length) errors.push(`${rangeText(outside)}-savolda variantlar sonidan tashqari harf`);
  if (errors.length) return { key: null, errors };
  const key: QuickKey = parsed.letters.map((l, i) =>
    t.prev[i]?.t === "void" ? { t: "void" } : l ? { t: "choice", v: [l] } : null,
  );
  return { key, errors: [] };
}

/** Ro'yxatdagi testlar soni (eng yangilari) */
export const QUICK_TARGETS_MAX = 8;

export interface QuickTarget {
  id: string;
  title: string;
  questionCount: number;
  pageCount: number;
  keyMissing: number;
}

export type QuickTargetsResult = { status: "forbidden" } | { status: "ok"; tests: QuickTarget[] };

/**
 * Mos testlar so'raladi (tekshiruvsiz so'rov yo'q): kalit — savollar soni javoblar soniga teng, hamma bo'limi
 * variantli; rasm — hali nashr qilinmagan, so'nggi kunlarda yaratilgan qoralama. Bankdan yig'ilgan (T-343) emas
 */
export const quickTargetsBody = z.discriminatedUnion("kind", [
  z.object({
    from: telegramProfileSchema,
    kind: z.literal("key"),
    answers: z.number().int().min(KEY_MIN_ANSWERS).max(QUICK_MAX_QUESTIONS),
  }),
  z.object({ from: telegramProfileSchema, kind: z.literal("pages") }),
]);
export type QuickTargetsBody = z.infer<typeof quickTargetsBody>;

/** Rasm biriktiriladigan qoralama shuncha kundan eski bo'lmasin */
export const QUICK_DRAFT_DAYS = 7;

/** Bitta xabarda ko'pi bilan shuncha rasm (albom 10 tagacha) */
export const QUICK_BOT_MAX_FILES = 10;

export const quickAttachBody = z
  .object({
    from: telegramProfileSchema,
    testId: z.string().min(1).max(40),
    key: z.string().min(1).max(2000).optional(),
    fileIds: z.array(z.string().min(1).max(200)).min(1).max(QUICK_BOT_MAX_FILES).optional(),
  })
  .refine((b) => Boolean(b.key) !== Boolean(b.fileIds), "key yoki fileIds (bittasi) kerak");
export type QuickAttachBody = z.infer<typeof quickAttachBody>;

export type QuickAttachResult =
  | { status: "key"; title: string; regraded: number }
  | { status: "pages"; title: string; added: number; failed: number; pageCount: number }
  | { status: "invalid"; title: string; errors: string[] }
  | { status: "missing" }
  | { status: "forbidden" };
