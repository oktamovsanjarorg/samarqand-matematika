import { messageDay, messageTime } from "@samarqand/shared";

const WEEK = ["Yak", "Dush", "Sesh", "Chor", "Pay", "Jum", "Shan"];

/** Ro'yxatdagi vaqt: bugun soat, shu hafta kun nomi, eskisi sana (Telegram kabi) */
export function listTime(iso: string, now = Date.now()): string {
  const day = messageDay(iso, now);
  if (day === "Bugun") return messageTime(iso);
  if (day === "Kecha") return day;
  const ago = (now - new Date(iso).getTime()) / 86_400_000;
  if (ago < 6) return WEEK[new Date(new Date(iso).getTime() + 5 * 3_600_000).getUTCDay()] ?? day;
  return day;
}
