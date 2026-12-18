/** "Bugun" sahifasining sof hisoblari (brauzer API'siga bog'liq emas, unit test qilinadi). Vaqt: Toshkent */
import type { MyAttendance, MyProfile } from "@samarqand/shared";

const DAY = 24 * 3600_000;
const MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];
const WEEKDAYS = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
const PARTS = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Tashkent",
});

function local(at: Date) {
  const p = Object.fromEntries(PARTS.formatToParts(at).map((x) => [x.type, x.value]));
  return { ymd: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** "2026-12-15" → "15-dekabr" */
export function uzDay(ymd: string): string {
  const [, m, d] = ymd.split("-").map(Number);
  return `${d}-${MONTHS[(m ?? 1) - 1]}`;
}

/** "seshanba" */
export const weekdayName = (ymd: string) =>
  (WEEKDAYS[new Date(`${ymd}T00:00:00Z`).getUTCDay()] ?? "").toLowerCase();

/** "2026-12-15" → "Dekabr" */
export function monthName(ymd: string): string {
  const m = MONTHS[Number(ymd.slice(5, 7)) - 1] ?? "";
  return m.charAt(0).toUpperCase() + m.slice(1);
}

/** "Bugun", "Ertaga" yoki "Shanba, 19-dekabr" */
export function dayLabel(ymd: string, now: Date): string {
  if (ymd === local(now).ymd) return "Bugun";
  if (ymd === local(new Date(now.getTime() + DAY)).ymd) return "Ertaga";
  return `${WEEKDAYS[new Date(`${ymd}T00:00:00Z`).getUTCDay()]}, ${uzDay(ymd)}`;
}

/** Ochiq test muddati: "bugun 20:00 gacha", "ertaga 20:00 gacha", "19-dekabr 20:00 gacha" */
export function untilLabel(iso: string, now: Date): string {
  const { ymd, time } = local(new Date(iso));
  const day = dayLabel(ymd, now);
  return `${day === "Bugun" || day === "Ertaga" ? day.toLowerCase() : uzDay(ymd)} ${time} gacha`;
}

/** Shu oydagi darslar, eskisidan yangisiga (panjara uchun) */
export function thisMonth(rows: MyAttendance[], now: Date): MyAttendance[] {
  const month = local(now).ymd.slice(0, 7);
  return rows.filter((r) => r.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date));
}

/** YYYY-MM-DD yoki ISO vaqt `days` kundan yangimi */
export const isRecent = (at: string, now: Date, days: number) =>
  !!at && new Date(at).getTime() >= now.getTime() - days * DAY;

/** BR-A04: hozir o'quvchining o'zi qila oladigan keyingi qadam */
export type AccessAction = "parent" | "pay" | "wait";

export function accessPlan(access: MyProfile["access"], pendingParents: number) {
  const left = [access.accepted, access.parentApproved, access.paid].filter((done) => !done).length;
  const action: AccessAction =
    !access.parentApproved && pendingParents === 0 ? "parent" : !access.paid ? "pay" : "wait";
  return { left, action };
}
