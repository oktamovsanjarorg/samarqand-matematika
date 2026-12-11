import { z } from "zod";

/**
 * T-224 (BR-S11): ulashilgan raqam ustoz ro'yxatidagi yozuvga mos keldi. Avtomatik birlashtirilmaydi:
 * odam o'zi tanlaydi ("men shuman" yoki "hech biri emasman"). T-372: ota-ona bu yerdan ulanmaydi, faqat havola bilan (BR-S05).
 */
export interface MatchStudent {
  /** User id */
  id: string;
  name: string;
  group: string | null;
}

export interface PhoneMatch {
  /** Ustoz shu raqam bilan qo'lda kiritgan, botga hali ulanmagan o'quvchilar */
  self: MatchStudent[];
}

export const phoneMatchAnswer = z.discriminatedUnion("answer", [
  z.object({ answer: z.literal("self"), id: z.string().min(1).max(40) }),
  z.object({ answer: z.literal("none") }),
]);
export type PhoneMatchAnswer = z.infer<typeof phoneMatchAnswer>;
