const DAYS = ["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"];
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

/**
 * Ota-onaga sana oddiy tilda: "12.12.2026" yoki "2026-12-12" → "Shanba, 12-dekabr".
 * Tanib bo'lmasa — o'zgarishsiz (xabar baribir ketadi).
 */
export function plainDay(date: string): string {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/u.exec(date) ?? /^(\d{4})-(\d{2})-(\d{2})$/u.exec(date);
  if (!m) return date;
  const [y, mo, d] = date.includes("-") ? [m[1], m[2], m[3]] : [m[3], m[2], m[1]];
  const at = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)));
  if (Number.isNaN(at.getTime()) || at.getUTCDate() !== Number(d)) return date;
  return `${DAYS[at.getUTCDay()]}, ${at.getUTCDate()}-${MONTHS[at.getUTCMonth()]}`;
}
