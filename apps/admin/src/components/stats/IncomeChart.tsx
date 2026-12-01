import { formatSum, type PaymentStats } from "@samarqand/shared";

const MONTHS = ["Yan", "Fev", "Mar", "Apr", "May", "Iyn", "Iyl", "Avg", "Sen", "Okt", "Noy", "Dek"];
const short = (m: string) => MONTHS[Number(m.slice(5, 7)) - 1] ?? m;

/** Ustun ustidagi qisqa summa: 1 250 000 → "1,3 mln", 450 000 → "450 ming" */
export function compactSum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "").replace(".", ",")} mln`;
  if (n >= 1000) return `${Math.round(n / 1000)} ming`;
  return String(n);
}

/** Oylik tushum ustunlari (T-211): tanlangan oy to'q rangda, oldingilari och */
export function IncomeChart({ months }: { months: PaymentStats["months"] }) {
  const max = Math.max(1, ...months.map((m) => m.sumUzs));
  const empty = months.every((m) => m.sumUzs === 0);
  return (
    <section className="card space-y-3" aria-label="Oylik tushum grafigi">
      <h3 className="font-bold">Oxirgi {months.length} oy tushumi</h3>
      {empty && <p className="text-sm text-hint">Bu oylarda toʻlov tasdiqlanmagan</p>}
      <ol className={`flex items-end gap-2 ${empty ? "h-0" : "h-36"}`}>
        {months.map((m, i) => (
          <li
            key={m.month}
            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
            data-testid="month-bar"
            aria-label={`${short(m.month)}: ${formatSum(m.sumUzs)} soʻm, ${m.count} ta toʻlov`}
          >
            <span className="text-xs font-semibold tabular-nums">{m.sumUzs ? compactSum(m.sumUzs) : ""}</span>
            <div
              className={`w-full rounded-t ${i === months.length - 1 ? "bg-brand" : "bg-brand/40"}`}
              style={{ height: `${(m.sumUzs / max) * 100}%` }}
            />
          </li>
        ))}
      </ol>
      <ol className="flex gap-2 text-center text-[11px] text-hint" aria-hidden>
        {months.map((m) => (
          <li key={m.month} className="min-w-0 flex-1">
            <span className="block">{short(m.month)}</span>
            <span className="block tabular-nums">{m.count} ta</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
