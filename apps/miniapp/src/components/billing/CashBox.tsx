import { formatSum, type PlanView } from "@samarqand/shared";
import { Banknote } from "lucide-react";

/** Naqd to'lash yo'li (BR-B09): pul ustozga beriladi, ustoz qayd etgach obuna ochiladi */
export function CashBox({ plans }: { plans: PlanView[] }) {
  return (
    <section className="card space-y-2" data-testid="cash">
      <h2 className="flex items-center gap-2 font-bold">
        <Banknote size={20} className="text-brand-text" /> Naqd toʻlash
      </h2>
      <p className="text-[15px]">
        Pulni darsda ustozga bering. Ustoz qayd etgach obuna shu yerda ochiladi va bot orqali xabar keladi.
      </p>
      {plans.length > 0 && (
        <ul className="space-y-1 text-sm">
          {plans.map((p) => (
            <li key={p.id} className="flex justify-between gap-2">
              <span className="min-w-0 truncate">
                {p.name} · {p.durationDays} kun
              </span>
              <b className="shrink-0">{formatSum(p.priceUzs)} soʻm</b>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
