import { formatSum } from "@samarqand/shared";
import { Undo2 } from "lucide-react";
import { useState } from "react";
import { loadSession } from "../../lib/session";
import { RejectForm } from "../ReviewParts";
import { Button } from "../ui";

/**
 * Tasdiqlangan to'lovni qaytarib olish (T-208, T-281, BR-B08): faqat ustoz, sabab bilan.
 * To'lovlar sahifasida ham, o'quvchi kartasida ham bir xil
 */
export function RevokePayment(p: { id: string; amountUzs: number; onDone: () => unknown }) {
  const [open, setOpen] = useState(false);
  if (loadSession()?.user.role !== "TEACHER") return null;
  if (!open)
    return (
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <Undo2 size={16} /> Toʻlovni qaytarib olish
      </Button>
    );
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
      <Button variant="ghost" onClick={() => setOpen(false)}>
        Yopish
      </Button>
    </div>
  );
}
