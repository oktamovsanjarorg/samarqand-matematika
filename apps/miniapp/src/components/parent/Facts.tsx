import type { MonthFact } from "./lessons";

/** Davr yakuni: nomi va sanog'i */
export function Facts({ items }: { items: MonthFact[] }) {
  return (
    <dl className="divide-y divide-line text-sub" data-testid="growth-facts">
      {items.map(({ label, value }) => (
        <div key={label} className="flex justify-between gap-3 py-2">
          <dt className="shrink-0 text-hint">{label}</dt>
          <dd className="min-w-0 text-right font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
