import type { AdminStudentCard } from "@samarqand/shared";
import { formatSum } from "@samarqand/shared";
import { CalendarCheck, CalendarX } from "lucide-react";
import { daysLeft, formatDate } from "../../lib/labels";
import { usePermissions } from "../../lib/permissions";
import { CashPaymentForm } from "../billing/CashPaymentForm";
import { EmptyState } from "../ui";
import { PaymentHistory } from "./PaymentHistory";

/** Obuna holati: qachongacha, necha kun qoldi, oxirgi tasdiqlangan to'lov (T-295) */
function Summary({ c }: { c: AdminStudentCard }) {
  const last = c.payments.find((p) => p.status === "APPROVED");
  const on = !!c.paidUntil;
  return (
    <section
      className={`card flex flex-wrap items-center gap-4 lg:col-span-2 ${on ? "" : "border border-danger/30"}`}
      data-testid="billing-summary"
      aria-label="Obuna holati"
    >
      <span
        className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${on ? "bg-success/15 text-success" : "bg-danger/15 text-danger"}`}
      >
        {on ? <CalendarCheck size={22} aria-hidden="true" /> : <CalendarX size={22} aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-hint">Obuna</p>
        <p className="whitespace-nowrap text-lg font-extrabold">
          {c.paidUntil ? `${formatDate(c.paidUntil).slice(0, 10)} gacha` : "Faol obuna yoʻq"}
        </p>
        {c.paidUntil && <p className="text-sm text-hint">yana {daysLeft(c.paidUntil)} kun</p>}
      </div>
      {last && (
        <div className="basis-full border-t border-hint/10 pt-3 text-sm sm:basis-auto sm:border-0 sm:pt-0 sm:text-right">
          <p className="text-xs font-semibold text-hint">Oxirgi toʻlov</p>
          <p className="font-bold tabular-nums">{formatSum(last.amountUzs)} soʻm</p>
          <p className="text-hint">{formatDate(last.createdAt).slice(0, 10)}</p>
        </div>
      )}
    </section>
  );
}

/** O'quvchi kartasining "To'lov" tabi (T-295): obuna holati, naqd to'lovni qayd etish (BR-B09), to'lovlar tarixi */
export function BillingTab({ c }: { c: AdminStudentCard }) {
  const canPay = usePermissions().includes("PAYMENTS");
  if (!canPay && !c.payments.length) return <EmptyState title="Toʻlov hali yoʻq" />;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Summary c={c} />
      {canPay && (
        <section className="card space-y-3" aria-label="Naqd toʻlov">
          <div>
            <h2 className="font-extrabold">Naqd pul qabul qilish</h2>
            <p className="text-sm text-hint">
              Oʻquvchi pulni qoʻlingizga bergan boʻlsa, shu yerda yozing. Chek shart emas, obuna darhol
              uzayadi.
            </p>
          </div>
          <CashPaymentForm studentId={c.student.id} paidUntil={c.paidUntil} />
        </section>
      )}
      <PaymentHistory c={c} />
    </div>
  );
}
