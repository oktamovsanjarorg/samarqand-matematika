const DAY = 86_400_000;
/** Toshkent UTC+5, yozgi vaqt yo'q */
const OFFSET = 5 * 3_600_000;
const MONTHS = "yanvar,fevral,mart,aprel,may,iyun,iyul,avgust,sentabr,oktabr,noyabr,dekabr".split(",");

const local = (t: number) => new Date(t + OFFSET);
const dayNo = (t: number) => Math.floor((t + OFFSET) / DAY);

/** "Bugun", "Kecha", "8-dekabr", boshqa yilda "8-dekabr 2025" */
export function messageDay(iso: string, now: number): string {
  const t = new Date(iso).getTime();
  const ago = dayNo(now) - dayNo(t);
  if (ago === 0) return "Bugun";
  if (ago === 1) return "Kecha";
  const d = local(t);
  const year = d.getUTCFullYear();
  const day = `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()] ?? ""}`;
  return year === local(now).getUTCFullYear() ? day : `${day} ${year}`;
}

/** "14:05" (Toshkent) */
export const messageTime = (iso: string) => local(new Date(iso).getTime()).toISOString().slice(11, 16);

/** Suhbat kunlarga bo'linadi (T-359): xabarlar tartibi saqlanadi */
export function byDay<T extends { createdAt: string }>(
  list: T[],
  now: number,
): { day: string; items: T[] }[] {
  const out: { day: string; items: T[] }[] = [];
  for (const m of list) {
    const day = messageDay(m.createdAt, now);
    const last = out.at(-1);
    if (last?.day === day) last.items.push(m);
    else out.push({ day, items: [m] });
  }
  return out;
}
