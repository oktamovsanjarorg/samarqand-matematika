const TZ = 5 * 3600_000;

/** "YYYY-MM" dan `by` oy keyingi (manfiy bo'lsa oldingi) oy */
export function shiftMonth(month: string, by: number): string {
  const [y = 0, m = 1] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/** Vaqt Toshkentda qaysi oyga tushadi */
export const tashkentMonth = (at: Date) => new Date(at.getTime() + TZ).toISOString().slice(0, 7);

/** Oxirgi n oy tushumi (tanlangan oy oxirgisi): to'lovlar tasdiqlangan oyiga qo'shiladi */
export function incomeByMonth(
  month: string,
  n: number,
  rows: { amountUzs: number; reviewedAt: Date | null }[],
) {
  const out = Array.from({ length: n }, (_, i) => ({
    month: shiftMonth(month, i - (n - 1)),
    sumUzs: 0,
    count: 0,
  }));
  const by = new Map(out.map((o) => [o.month, o]));
  for (const r of rows) {
    const b = r.reviewedAt ? by.get(tashkentMonth(r.reviewedAt)) : undefined;
    if (!b) continue;
    b.sumUzs += r.amountUzs;
    b.count++;
  }
  return out;
}

/** Oyda to'lagan o'quvchilar: avval tasdiqlangan to'lovi bo'lmaganlar birinchi marta to'lagan */
export function payersOf(paidInMonth: string[], paidBefore: Set<string>) {
  const users = new Set(paidInMonth);
  const first = [...users].filter((u) => !paidBefore.has(u)).length;
  return { first, renewed: users.size - first };
}
