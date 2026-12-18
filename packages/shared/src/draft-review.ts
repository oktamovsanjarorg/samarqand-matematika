import { z } from "zod";

/** T-404: qoralama (chernovik) rasmlari. Majburiy emas, sozlamada test bo'yicha majburiy qilinadi */
export const MAX_DRAFT_PHOTOS = 10;

/** Savol bo'yicha AI xulosasi: qoralamada yechim bormi va yo'li to'g'rimi */
export const DRAFT_VERDICTS = ["METHOD_OK", "METHOD_ERROR", "NO_WORK", "UNREADABLE"] as const;
export type DraftVerdictKind = (typeof DRAFT_VERDICTS)[number];

export const DRAFT_VERDICT_LABELS: Record<DraftVerdictKind, string> = {
  METHOD_OK: "Yechim yoʻli toʻgʻri",
  METHOD_ERROR: "Yechimda xato bor",
  NO_WORK: "Qoralamada yechim yoʻq",
  UNREADABLE: "Oʻqib boʻlmadi",
};

/**
 * Model qaytaradigan tuzilgan javob (structured outputs: faqat enum, string, boolean, massiv).
 * Hukm taklif xolos: yakuniy so'z ustozda (BR-W06).
 */
export const draftVerdict = z.object({
  questions: z.array(
    z.object({
      q: z.number(),
      verdict: z.enum(DRAFT_VERDICTS),
      /** O'quvchi belgilagan javob qoralamadagi yechimdan kelib chiqadimi */
      answerFollows: z.boolean(),
      /** Xato qayerda (bo'sh bo'lishi mumkin), o'zbek lotinida */
      mistake: z.string(),
      /** Ustoz uchun 1–2 gap, o'zbek lotinida */
      note: z.string(),
    }),
  ),
  /** Butun qoralama bo'yicha ustoz uchun qisqa xulosa */
  summary: z.string(),
});
export type DraftVerdict = z.infer<typeof draftVerdict>;

/**
 * Shubha belgisi: javob belgilangan, lekin qoralamada yechim yo'q yoki javob yechimdan kelib chiqmaydi
 * (tasodifiy belgilangan yoki ko'chirilgan bo'lishi mumkin). O'quvchiga ko'rsatilmaydi (BR-W05).
 */
export const isGuessFlag = (q: DraftVerdict["questions"][number]) =>
  q.verdict === "NO_WORK" || (q.verdict !== "UNREADABLE" && !q.answerFollows);

export type DraftReviewStatus = "PENDING" | "RUNNING" | "DONE" | "FAILED";

/** Ustozga ko'rinadigan qoralama: rasmlar va AI xulosasi */
export interface AdminDraftView {
  photos: string[];
  review: {
    status: DraftReviewStatus;
    verdict: DraftVerdict | null;
    flagged: number;
    disagreed: boolean;
  } | null;
}

export const draftDisagreeBody = z.object({ disagreed: z.boolean() });
