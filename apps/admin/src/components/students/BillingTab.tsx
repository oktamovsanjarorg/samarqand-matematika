import { canTakeCash, type AdminStudentCard } from "@samarqand/shared";
import { Button, Hero } from "@samarqand/ui";
import { Plus } from "lucide-react";
import { daysLeft, formatDate } from "../../lib/labels";
import { usePermissions } from "../../lib/permissions";
import { EmptyState } from "../ui";
import { PaymentHistory } from "./PaymentHistory";

/**
 * O'quvchi kartasining "To'lov" bo'limi (T-295, R-08 panel-08): obuna holati, naqd to'lov (BR-B09, pastdan
 * oyna), to'lovlar tarixi
 */
export function BillingTab({ c, onPay }: { c: AdminStudentCard; onPay: () => void }) {
  const canPay = canTakeCash(usePermissions());
  if (!canPay && !c.payments.length) return <EmptyState title="Toʻlov hali yoʻq" />;
  const until = c.paidUntil;
  return (
    <>
      <Hero
        testId="billing-summary"
        label={until ? "Toʻlangan" : "Toʻlov"}
        value={until ? `${formatDate(until).slice(0, 10)} gacha` : "Faol obuna yoʻq"}
      >
        {until && <p className="text-sub text-white/85">yana {daysLeft(until)} kun</p>}
        {canPay && (
          <Button variant="inverse" wide className="mt-3" icon={<Plus size={18} />} onClick={onPay}>
            Toʻlov kiritish
          </Button>
        )}
      </Hero>
      <PaymentHistory c={c} />
    </>
  );
}
