import type { AdminStudentCard } from "@samarqand/shared";
import { usePermissions } from "../../lib/permissions";
import { CashPaymentForm } from "../billing/CashPaymentForm";
import { EmptyState } from "../ui";
import { PaymentsSection } from "./HistorySections";

/** O'quvchi kartasining "To'lov" tabi: naqd to'lovni qayd etish (BR-B09) va oxirgi to'lovlar */
export function BillingTab({ c }: { c: AdminStudentCard }) {
  const canPay = usePermissions().includes("PAYMENTS");
  if (!canPay && !c.payments.length) return <EmptyState title="Toʻlov hali yoʻq" />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {canPay && (
        <section className="card space-y-3" aria-label="Naqd toʻlov">
          <div>
            <h2 className="font-extrabold">Naqd toʻlov</h2>
            <p className="text-xs text-hint">
              Pulni qoʻlda olgan boʻlsangiz shu yerda belgilang: chek kerak emas
            </p>
          </div>
          <CashPaymentForm studentId={c.student.id} paidUntil={c.paidUntil} />
        </section>
      )}
      <PaymentsSection c={c} />
    </div>
  );
}
