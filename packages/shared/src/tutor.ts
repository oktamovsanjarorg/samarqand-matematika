import { z } from "zod";

/**
 * Yordamchi rejimlari (PLAN §7):
 * PRACTICE — mavzu testi savoli, ishora darajalari (BR-T02);
 * REVIEW — haftalik test yopilgach xatoni tushuntirish;
 * FREE — erkin savol (ochiq haftalik test savollari bo'yicha yordam yo'q, BR-T01).
 */
export const TUTOR_MODES = ["PRACTICE", "REVIEW", "FREE"] as const;
export type TutorMode = (typeof TUTOR_MODES)[number];

export const TUTOR_MESSAGE_MAX = 2000;

export const startTutorInput = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("PRACTICE"), attemptId: z.string().min(1), questionId: z.string().min(1) }),
  z.object({ mode: z.literal("REVIEW"), attemptId: z.string().min(1), questionId: z.string().min(1) }),
  // fresh: yangi suhbat (T-353); oxirgi suhbat bo'sh bo'lsa o'shaning o'zi qaytadi
  z.object({ mode: z.literal("FREE"), fresh: z.boolean().optional() }),
]);
export type StartTutorInput = z.infer<typeof startTutorInput>;

/** Matn yoki rasm (T-170) bo'lishi shart; rasm avval /tutor/chats/:id/photos ga yuklanadi */
export const tutorMessageInput = z
  .object({
    text: z.string().trim().max(TUTOR_MESSAGE_MAX).default(""),
    photoId: z.string().uuid().optional(),
  })
  .refine((m) => m.text.length > 0 || !!m.photoId, { message: "Savol yozing yoki rasm yuboring" });
export type TutorMessageInput = z.infer<typeof tutorMessageInput>;

export interface TutorMessageView {
  id: string;
  role: "USER" | "ASSISTANT";
  text: string;
  /** O'quvchi yuborgan rasm (T-170) */
  photoId: string | null;
  createdAt: string;
}

export interface TutorChatView {
  id: string;
  mode: TutorMode;
  messages: TutorMessageView[];
  /** Bugun qolgan so'rovlar (BR-T03) */
  remaining: number;
}

/** O'quvchining o'z erkin suhbatlari (T-353), yangisi birinchi */
export interface MyTutorChatRow {
  id: string;
  /** Birinchi savolning boshi; faqat rasm yuborilgan bo'lsa bo'sh */
  title: string;
  lastAt: string;
}
export const TUTOR_CHATS_SHOWN = 20;

/** Ustoz: suhbatlar ro'yxati (BR-T04). messages — o'quvchi so'rovlari soni (ishora statistikasi, Q-07) */
export interface AdminTutorChatRow {
  id: string;
  mode: TutorMode;
  student: { userId: string; name: string };
  question: string | null;
  asked: number;
  lastAt: string;
}

export interface AdminTutorChat extends Omit<AdminTutorChatRow, "asked"> {
  messages: TutorMessageView[];
}

export const adminTutorQuery = z.object({
  mode: z.enum(TUTOR_MODES).optional(),
  userId: z.string().min(1).optional(),
});
