import { z } from "zod";
import { telegramProfileSchema } from "./telegram-profile";

/** Ustoz bilan yozishma (T-358, BR-X01..X03): o'quvchi yoki ota-ona yozadi, xodim paneldan javob beradi */
export const MESSAGE_MAX = 2000;
/** Bir soatda bitta odamdan (BR-X02) */
export const MESSAGES_PER_HOUR = 20;

const text = z
  .string()
  .trim()
  .min(1, "Xabar boʻsh")
  .max(MESSAGE_MAX, `Xabar ${MESSAGE_MAX} belgidan oshmasin`);
export const messageInput = z.object({ text });
export type MessageInput = z.infer<typeof messageInput>;

/** Bot → API: shaxsiy chatga yozilgan oddiy matn */
export const botMessageBody = z.object({ from: telegramProfileSchema, text: z.string().min(1).max(5000) });
/** sent: ustozga yetdi; limit: soatlik chegara; long: matn uzun; staff: xodim yozgan; closed: bloklangan */
export type BotMessageStatus = "sent" | "limit" | "long" | "staff" | "closed";

export interface MessageView {
  id: string;
  /** IN: o'quvchi yoki ota-onadan, OUT: xodimdan */
  direction: "IN" | "OUT";
  text: string;
  /** OUT: faqat xodimga javob yozganning ismi; o'quvchi va ota-onaga null */
  author: string | null;
  /** OUT: Telegram'ga yetdimi (bot bloklangan bo'lsa false; ilovada baribir ko'rinadi) */
  delivered: boolean;
  createdAt: string;
}

export type ThreadRole = "STUDENT" | "PARENT";
/** Suhbat egasi: ota-onada farzandlari, o'quvchida o'zi */
export interface ThreadPerson {
  userId: string;
  name: string;
  role: ThreadRole;
  students: { userId: string; name: string; groupName: string | null }[];
}
export interface ThreadRow extends ThreadPerson {
  lastText: string;
  lastAt: string;
  lastDirection: "IN" | "OUT";
  /** Javob kutayotgan xabarlar soni */
  waiting: number;
  /** T-380: oxirgi javobimiz Telegram'ga yetmagan (botni bloklagan yoki o'chirgan) */
  problem: boolean;
}
export interface ThreadView extends ThreadPerson {
  phone: string | null;
  /** Botga kirganmi: aks holda xabar yozib bo'lmaydi */
  reachable: boolean;
  waiting: number;
  messages: MessageView[];
}
export const THREAD_FILTERS = ["waiting", "all", "problems"] as const;
export type ThreadFilter = (typeof THREAD_FILTERS)[number];
