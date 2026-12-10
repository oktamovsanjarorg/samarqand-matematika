import type { MonthFact } from "./lessons";

/** Davr yakuni: nomi, sanog'i va kunlari */
export function Facts({ items }: { items: MonthFact[] }) {
  return (
    <dl className="divide-y divide-hint/10 text-sm" data-testid="growth-facts">
      {items.map(({ label, value, dates }) => (
        <div key={label} className="flex justify-between gap-3 py-2">
          <dt className="shrink-0 text-hint">{label}</dt>
          <dd className="min-w-0 text-right font-bold tabular-nums">
            {value}
            {dates && <span className="block text-xs font-normal text-hint">{dates}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
