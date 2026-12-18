import { formatSum, type PlanView } from "@samarqand/shared";
import { Block } from "@samarqand/ui";

/** Naqd to'lash yo'li (BR-B09): pul ustozga beriladi, ustoz qayd etgach to'lov ochiladi */
export function CashBox({ plans }: { plans: PlanView[] }) {
  return (
    <Block title="Naqd" testId="cash">
      <p>Pulni darsda ustozga bering. Ustoz kiritgan zahoti shu yerda va botda koʻrinadi.</p>
      {plans.map((p) => (
        <p key={p.id} className="mt-2 flex justify-between gap-3">
          <span className="min-w-0 text-hint">
            {p.name}, {p.durationDays} kun
          </span>
          <b className="shrink-0">{formatSum(p.priceUzs)} soʻm</b>
        </p>
      ))}
    </Block>
  );
}
