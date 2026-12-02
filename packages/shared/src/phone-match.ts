import { z } from "zod";
import type { RoleName } from "./roles";

/**
 * T-224 (BR-S11): ulashilgan raqam ustoz ro'yxatidagi yozuvga mos keldi. Avtomatik birlashtirilmaydi:
 * odam o'zi tanlaydi ("men shuman", "ota-onasiman" yoki "hech biri emasman").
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
  /** Ustoz shu raqamni ota-ona raqami deb yozgan o'quvchilar */
  children: MatchStudent[];
}

export const phoneMatchAnswer = z.discriminatedUnion("answer", [
  z.object({ answer: z.literal("self"), id: z.string().min(1).max(40) }),
  z.object({ answer: z.literal("parent") }),
  z.object({ answer: z.literal("none") }),
]);
export type PhoneMatchAnswer = z.infer<typeof phoneMatchAnswer>;

/** Javobdan keyingi rol: PARENT bo'lsa ilova qayta kiradi (yangi token) */
export interface PhoneMatchResult {
  role: RoleName;
}
