import { tashkentDayStart } from "../common/time";
import { plainDay } from "./plain-date";

const DAY = 86_400_000;
const CLOCK = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tashkent",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const tashkentIso = (d: Date) => new Date(d.getTime() + 5 * 3_600_000).toISOString().slice(0, 10);

/** Toshkent kunlari farqi: bugun 0, ertaga 1 */
export const daysUntil = (at: Date, now: Date) =>
  Math.round((tashkentDayStart(at).getTime() - tashkentDayStart(now).getTime()) / DAY);

/** "20-dekabr" (hafta kunisiz) */
export const dayMonth = (at: Date) => plainDay(tashkentIso(at)).split(", ")[1] ?? "";

/** Qachongacha ochiqligi: "Bugun 20:00", "Ertaga 20:00", "20-dekabr 20:00" */
export function untilText(at: Date, now: Date): string {
  const days = daysUntil(at, now);
  const day = days === 0 ? "Bugun" : days === 1 ? "Ertaga" : dayMonth(at);
  return `${day} ${CLOCK.format(at)}`;
}
