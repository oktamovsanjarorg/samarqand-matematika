import { formatSum } from "@samarqand/shared";
import { Undo2 } from "lucide-react";
import { useState } from "react";
import { loadSession } from "../../lib/session";
import { RejectForm } from "../ReviewParts";
import { Button } from "../ui";

export const canRevoke = () => loadSession()?.user.role === "TEACHER";

/** Qaytarib olish oynasi: nima bo'lishi, sabab va tasdiq (T-208, T-281) */
export function RevokeForm(p: { id: string; amountUzs: number; onDone: () => unknown; onClose: () => void }) {
  return (
    <div
      className="space-y-2 rounded-xl border border-danger/40 bg-danger/5 p-3"
      data-testid="revoke-payment"
    >
      <p className="text-sm">
        {formatSum(p.amountUzs)} soʻm tushumdan chiqadi, obuna shu toʻlov kunlariga qisqaradi (keyingi
        toʻlovlari surilib, kunlari saqlanadi). Sabab oʻquvchiga boradi.
      </p>
      <RejectForm
        url={`/admin/payments/${p.id}/revoke`}
        placeholder="Sabab (oʻquvchiga yuboriladi)"
        confirmLabel="Ha, qaytarib olish"
        onDone={() => void p.onDone()}
      />
      <Button variant="ghost" onClick={p.onClose}>
        Yopish
      </Button>
    </div>
  );
}

/**
 * Tasdiqlangan to'lovni qaytarib olish (T-208, T-281, BR-B08): faqat ustoz, sabab bilan.
 * To'lovlar sahifasida; o'quvchi kartasida ixcham tugma bilan RevokeForm ishlatiladi (T-295)
 */
export function RevokePayment(p: { id: string; amountUzs: number; onDone: () => unknown }) {
  const [open, setOpen] = useState(false);
  if (!canRevoke()) return null;
  if (!open)
    return (
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <Undo2 size={16} /> Toʻlovni qaytarib olish
      </Button>
    );
  return <RevokeForm {...p} onClose={() => setOpen(false)} />;
}
