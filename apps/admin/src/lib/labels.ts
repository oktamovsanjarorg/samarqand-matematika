const fmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tashkent",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Toshkent vaqti bilan "20.11.2026, 15:09" */
export function formatDate(iso: string): string {
  const p = Object.fromEntries(fmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}.${p.month}.${p.year}, ${p.hour}:${p.minute}`;
}

/** Obuna holati (T-094, T-110): "Obuna 21.12.2026 gacha" yoki "Toʻlov qilinmagan" */
export const paidLabel = (paidUntil: string | null) =>
  paidUntil ? `Obuna ${formatDate(paidUntil).slice(0, 10)} gacha` : "Toʻlov qilinmagan";

/** T-295: bazadagi nomdagi noto'g'ri tutuq belgisini (to‘lov, to'lov) ʻ ga almashtiradi (o', g' dan keyin) */
export const uzText = (s: string) => s.replace(/([oOgG])[‘’'`]/g, "$1ʻ");

/** T-295: obuna tugashiga necha kun qoldi (bugun tugasa 0) */
export const daysLeft = (until: string, now = Date.now()) =>
  Math.max(0, Math.ceil((new Date(until).getTime() - now) / 86_400_000));
