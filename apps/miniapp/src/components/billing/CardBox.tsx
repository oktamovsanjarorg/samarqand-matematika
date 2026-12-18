import type { BillingCard } from "@samarqand/shared";
import { Button } from "@samarqand/ui";
import { Check, Copy } from "lucide-react";
import { useState } from "react";

const groups = (n: string) => n.replace(/(\d{4})(?=\d)/g, "$1 ");

/** Karta raqami nusxa olish tugmasi bilan (bank ilovasiga qo'yish uchun) */
export function CardBox({ card }: { card: BillingCard }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(card.number).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  const Icon = copied ? Check : Copy;
  return (
    <div className="flex items-center gap-3" data-testid="card">
      <div className="min-w-0 flex-1">
        <p className="text-lg font-bold tabular-nums">{groups(card.number)}</p>
        <p className="text-sub text-hint">{card.holder}</p>
      </div>
      <Button
        variant="secondary"
        size="sm"
        aria-label="Karta raqamini nusxalash"
        icon={<Icon size={16} aria-hidden />}
        onClick={copy}
      >
        Nusxa
      </Button>
    </div>
  );
}
