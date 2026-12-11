const TASHKENT_OFFSET = 5 * 3600_000;

/** Toshkent oyi chegaralari UTC'da: [oy boshi, keyingi oy boshi) */
export function monthBounds(month: string): { gte: Date; lt: Date } {
  const [y = 0, m = 0] = month.split("-").map(Number);
  return {
    gte: new Date(Date.UTC(y, m - 1, 1) - TASHKENT_OFFSET),
    lt: new Date(Date.UTC(y, m, 1) - TASHKENT_OFFSET),
  };
}

/** Toshkent bo'yicha joriy oy "YYYY-MM" */
export const tashkentMonth = (now: Date) =>
  new Date(now.getTime() + TASHKENT_OFFSET).toISOString().slice(0, 7);
