const NAMES = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentabr",
  "Oktabr",
  "Noyabr",
  "Dekabr",
];

/** "2026-12" → "Dekabr 2026" */
export function monthTitle(month: string): string {
  const [y, m] = month.split("-");
  return `${NAMES[Number(m) - 1] ?? m} ${y}`;
}

/** [oldin, ..., keyin] oraliqdagi oylar, yangisi birinchi (eng ko'pi `max` ta) */
export function monthsBetween(since: string, current: string, max = 12): string[] {
  const out: string[] = [];
  let [y, m] = current.split("-").map(Number) as [number, number];
  while (out.length < max && `${y}-${String(m).padStart(2, "0")}` >= since) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    if (--m === 0) [y, m] = [y - 1, 12];
  }
  return out;
}
