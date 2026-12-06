import { formatSum, type AdminStudentCard, type MyPayment, type PaymentStatus } from "@samarqand/shared";
import { useQueryClient } from "@tanstack/react-query";
import { Banknote, Check, Clock, Receipt, Undo2, X } from "lucide-react";
import { useState } from "react";
import { canRevoke, RevokeForm } from "../billing/RevokePayment";
import { formatDate, uzText } from "../../lib/labels";
import { Badge } from "../ui";

const STATUS: Record<
  PaymentStatus,
  { label: string; tone: "accent" | "success" | "danger"; icon: typeof Check }
> = {
  PENDING: { label: "Kutilmoqda", tone: "accent", icon: Clock },
  APPROVED: { label: "Tasdiqlangan", tone: "success", icon: Check },
  REJECTED: { label: "Rad etilgan", tone: "danger", icon: X },
};
const DOT = {
  accent: "bg-accent/15 text-accent",
  success: "bg-success/15 text-success",
  danger: "bg-danger/15 text-danger",
};

function Row({ p, onDone }: { p: MyPayment; onDone: () => unknown }) {
  const [open, setOpen] = useState(false);
  const st = STATUS[p.status];
  const Icon = st.icon;
  const revocable = p.status === "APPROVED" && canRevoke();
  return (
    <li className="space-y-2 py-3" data-testid="card-payment">
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${DOT[st.tone]}`}
        >
          <Icon size={16} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-extrabold tabular-nums">{formatSum(p.amountUzs)} soʻm</span>
            <Badge tone={st.tone}>{st.label}</Badge>
          </p>
          <p className="flex flex-wrap items-center gap-x-3 text-xs text-hint">
            <span className="inline-flex items-center gap-1">
              {p.method === "CASH" ? (
                <Banknote size={13} aria-hidden="true" />
              ) : (
                <Receipt size={13} aria-hidden="true" />
              )}
              {p.method === "CASH" ? "Naqd" : "Chek"}
            </span>
            <span>{uzText(p.planName)}</span>
            <span>{formatDate(p.createdAt).slice(0, 10)}</span>
          </p>
          {p.reviewNote && (
            <p className="mt-1 text-xs">
              <span className="text-hint">{p.status === "APPROVED" ? "Izoh: " : "Sabab: "}</span>
              {p.reviewNote}
            </p>
          )}
        </div>
        {revocable && !open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Toʻlovni qaytarib olish"
            title="Toʻlovni qaytarib olish"
            className="tap inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-hint hover:bg-danger/10 hover:text-danger"
          >
            <Undo2 size={16} />
          </button>
        )}
      </div>
      {open && (
        <RevokeForm id={p.id} amountUzs={p.amountUzs} onDone={onDone} onClose={() => setOpen(false)} />
      )}
    </li>
  );
}

/**
 * O'quvchi kartasidagi to'lovlar tarixi (T-111, T-281, T-295): summa katta, tur, tarif va kun kichik;
 * tasdiqlanganda izoh, rad etilganda sabab; qaytarib olish ixcham tugma orqali (faqat ustoz)
 */
export function PaymentHistory({ c }: { c: AdminStudentCard }) {
  const qc = useQueryClient();
  const done = () =>
    Promise.all(
      [["student", c.student.id], ["students"], ["payments"], ["income"]].map((queryKey) =>
        qc.invalidateQueries({ queryKey }),
      ),
    );
  if (!c.payments.length) return null;
  return (
    <section className="card" data-testid="card-payments" aria-label="Toʻlovlar tarixi">
      <h2 className="font-extrabold">Toʻlovlar tarixi</h2>
      <p className="text-xs text-hint">Oxirgi {c.payments.length} ta toʻlov, yangisi yuqorida</p>
      <ul className="divide-y divide-hint/10">
        {c.payments.map((p) => (
          <Row key={p.id} p={p} onDone={done} />
        ))}
      </ul>
    </section>
  );
}
