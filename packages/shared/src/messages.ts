import { z } from "zod";
import { telegramProfileSchema } from "./telegram-profile";

/** Ustoz bilan yozishma (T-358, BR-X01..X03): o'quvchi yoki ota-ona yozadi, xodim paneldan javob beradi */
export const MESSAGE_MAX = 2000;
/** Bir soatda bitta odamdan (BR-X02) */
export const MESSAGES_PER_HOUR = 20;
/** t1218: guruhsiz (o'quvchi bo'lmagan) odam sutkada shuncha xabar yozadi: ustozga takroriy xabar bilan halaqit bermaydi */
export const GROUPLESS_MESSAGES_PER_DAY = 5;
/** Guruhsiz odamning yangi xabari haqida ustozga shuncha vaqtda bir marta bot xabari boradi */
export const GROUPLESS_NOTIFY_HOURS = 6;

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
  /**
   * T-382 (faqat xodimga): text: odam yoki xodim yozgani; bot: bot avtomatik yuborgani;
   * event: ilovadagi ish (test, to'lov, ota-ona ulanishi) bazadagi tarixdan
   */
  kind?: "text" | "bot" | "event";
  /** event: e'tibor kerak (rad etilgan to'lov va h.k.) */
  problem?: boolean;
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
  /** T-382: oxirgisi bot xabari yoki ilovadagi ish (yozishma emas) */
  lastKind: "text" | "bot" | "event";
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
