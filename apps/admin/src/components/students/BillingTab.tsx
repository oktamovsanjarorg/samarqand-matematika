import { canTakeCash, type AdminStudentCard } from "@samarqand/shared";
import { Button, Hero } from "@samarqand/ui";
import { Plus } from "lucide-react";
import { daysLeft, formatDate } from "../../lib/labels";
import { usePermissions } from "../../lib/permissions";
import { loadSession } from "../../lib/session";
import { EmptyState } from "../ui";
import { PaidUntilEdit } from "./PaidUntilEdit";
import { PaymentHistory } from "./PaymentHistory";
import { PricingBlock } from "./PricingBlock";

/**
 * O'quvchi kartasining "To'lov" bo'limi (T-295, R-08 panel-08): obuna holati, naqd to'lov (BR-B09, pastdan
 * oyna), to'lovlar tarixi. T-398: ustozga to'lov rejimi (bepul yoki chegirma)
 */
export function BillingTab({ c, onPay }: { c: AdminStudentCard; onPay: () => void }) {
  const canPay = canTakeCash(usePermissions());
  if (!canPay && !c.payments.length) return <EmptyState title="Toʻlov hali yoʻq" />;
  const until = c.paidUntil;
  const free = c.student.accessMode === "FREE";
  const teacher = loadSession()?.user.role === "TEACHER";
  return (
    <>
      <Hero
        testId="billing-summary"
        label={until ? "Toʻlangan" : "Toʻlov"}
        value={until ? `${formatDate(until).slice(0, 10)} gacha` : free ? "Bepul" : "Faol obuna yoʻq"}
      >
        {until && (
          <div className="flex items-center gap-2">
            <p className="text-sub text-white/85">yana {daysLeft(until)} kun</p>
            {teacher && c.billingMode === "ROLLING" && <PaidUntilEdit id={c.student.id} until={until} />}
          </div>
        )}
        {canPay && (
          <Button variant="inverse" wide className="mt-3" icon={<Plus size={18} />} onClick={onPay}>
            Toʻlov kiritish
          </Button>
        )}
      </Hero>
      {teacher && <PricingBlock key={`${c.student.accessMode}${JSON.stringify(c.student.discount)}`} c={c} />}
      <PaymentHistory c={c} />
    </>
  );
}
