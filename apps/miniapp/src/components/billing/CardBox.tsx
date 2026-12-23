import type { BillingCard } from "@samarqand/shared";
import { Button, useCopy } from "@samarqand/ui";
import { Check, Copy } from "lucide-react";

const groups = (n: string) => n.replace(/(\d{4})(?=\d)/g, "$1 ");

/** Karta raqami nusxa olish tugmasi bilan (bank ilovasiga qo'yish uchun) */
export function CardBox({ card }: { card: BillingCard }) {
  const { state, copy } = useCopy();
  const Icon = state === "ok" ? Check : Copy;
  return (
    <div className="flex items-center gap-3" data-testid="card">
      <div className="min-w-0 flex-1">
        <p className="text-lg font-bold tabular-nums">{groups(card.number)}</p>
        <p className="text-sub text-hint">{card.holder}</p>
        <p aria-live="polite" className={state === "fail" ? "text-sub text-danger" : "sr-only"}>
          {state === "fail" && "Nusxalanmadi. Raqamni bosib turib, oʻzingiz nusxalang."}
          {state === "ok" && "Karta raqami nusxalandi"}
        </p>
      </div>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Karta raqamini nusxalash"
        icon={<Icon size={16} aria-hidden />}
        onClick={() => copy(card.number)}
      >
        Nusxa
      </Button>
    </div>
  );
}
