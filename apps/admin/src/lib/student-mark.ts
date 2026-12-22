import { EXPIRING_DAYS, type AdminStudentRow } from "@samarqand/shared";
import { discountText } from "./discount";
import { formatDate } from "./labels";

const DAY_MS = 86_400_000;

/** "dd.mm", Toshkent vaqti */
const shortDay = (iso: string) => formatDate(iso).slice(0, 5);

export interface StudentMark {
  tone: "bad" | "warn" | "neutral";
  text: string;
}

/** Obuna tugaganiga necha kun bo'ldi (kamida 1: bugun tugagani ham qarz) */
export const overdueDays = (expiredAt: string, now = Date.now()) =>
  Math.max(1, Math.floor((now - Date.parse(expiredAt)) / DAY_MS));

type Fields = Pick<
  AdminStudentRow,
  | "blocked"
  | "acceptedAt"
  | "accessMode"
  | "discount"
  | "paidUntil"
  | "expiredAt"
  | "linked"
  | "parentPhones"
  | "parentsPending"
  | "notedParentPhones"
  | "archived"
>;

const owes = (s: Fields) => s.accessMode === "AUTO" && !s.paidUntil;

/** Tartib: ochiq qarz (kunlari bilan), botga kirmagan, hech to'lamagan */
function money(s: Fields, now: number): StudentMark | null {
  if (owes(s) && s.expiredAt) return { tone: "bad", text: `${overdueDays(s.expiredAt, now)} kun qarzdor` };
  if (!s.linked) return { tone: "warn", text: "botga kirmagan" };
  return owes(s) ? { tone: "bad", text: "toʻlov qilinmagan" } : null;
}

function parent(s: Fields): StudentMark | null {
  if (s.parentPhones.length) return null;
  const waiting = s.parentsPending > 0 || s.notedParentPhones.length > 0;
  return { tone: "warn", text: waiting ? "ota-ona kutilmoqda" : "ota-onasi ulanmagan" };
}

/** T-127: tugayotgan obuna sanasi bilan (eslatib qo'yish uchun) */
function expiring(s: Fields, now: number): StudentMark | null {
  if (s.accessMode !== "AUTO" || !s.paidUntil) return null;
  if (Date.parse(s.paidUntil) - now >= EXPIRING_DAYS * DAY_MS) return null;
  return { tone: "warn", text: `toʻlov ${shortDay(s.paidUntil)} gacha` };
}

function discounted(s: Fields): StudentMark | null {
  const text = discountText(s.discount);
  return text ? { tone: "neutral", text } : null;
}

/** T-406 (BR-S14): qarz arxivlangan kuni to'xtaydi, lekin yashirilmaydi */
function archivedMark(s: Fields, at: string): StudentMark {
  if (owes(s) && s.expiredAt)
    return { tone: "bad", text: `${overdueDays(s.expiredAt, Date.parse(at))} kun qarzdor` };
  return { tone: "neutral", text: "arxivda" };
}

/**
 * R-08 (panel-07): ro'yxatda faqat muammo belgilanadi, bitta eng muhimi. Tartib: bloklangan, arxivda, kirish yopiq,
 * ochiq qarz, botga kirmagan, to'lov, tugayotgan obuna, ota-ona. Muammo bo'lmasa "bepul" (T-298), chegirma
 * (T-398, "−20%") yoki hech narsa
 */
export function studentMark(s: Fields, now = Date.now()): StudentMark | null {
  if (s.blocked) return { tone: "bad", text: "bloklangan" };
  if (s.archived) return archivedMark(s, s.archived.at);
  if (!s.acceptedAt) return { tone: "warn", text: "qabul qilinmagan" };
  if (s.accessMode === "CLOSED") return { tone: "bad", text: "kirish yopiq" };
  return (
    money(s, now) ??
    expiring(s, now) ??
    parent(s) ??
    (s.accessMode === "FREE" ? { tone: "neutral", text: "bepul" } : discounted(s))
  );
}
