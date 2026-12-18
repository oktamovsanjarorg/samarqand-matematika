import { formatSum, type PlanView } from "@samarqand/shared";
import { cx } from "@samarqand/ui";

export function PlanPicker(p: { plans: PlanView[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="space-y-2" role="radiogroup" aria-label="Tarif">
      {p.plans.map((plan) => {
        const on = plan.id === p.value;
        return (
          <button
            key={plan.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => p.onChange(plan.id)}
            className={cx(
              "tap flex min-h-row w-full items-center gap-3 rounded-ctl border-2 px-3 py-2 text-left",
              on ? "border-brand bg-brand/5" : "border-line",
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{plan.name}</span>
              <span className="block text-sub text-hint">
                {plan.description ?? `${plan.durationDays} kun barcha darslar va testlar`}
              </span>
            </span>
            <span className="shrink-0 font-bold text-brand">{formatSum(plan.priceUzs)} soʻm</span>
          </button>
        );
      })}
    </div>
  );
}
