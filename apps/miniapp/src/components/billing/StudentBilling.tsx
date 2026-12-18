import type { BillingView } from "@samarqand/shared";
import { Hero, Skeleton } from "@samarqand/ui";
import { useBackButton } from "../../hooks/useBackButton";
import { billingBase, useBilling } from "../../lib/billing";
import { useProfile } from "../../lib/me";
import { uzDay } from "../../lib/today";
import { resultDay } from "../results/results";
import { PageScreen } from "../PageScreen";
import { ErrorState } from "../states";
import { HeroMark } from "../today/AccessSteps";
import { CardPay } from "./CardPay";
import { CashBox } from "./CashBox";
import { PaymentHistory } from "./PaymentHistory";

const DAY_MS = 86_400_000;

/** Sahifadagi bitta javob: qachongacha to'langan */
function Status({ v }: { v: BillingView }) {
  const full = useProfile().data?.access.full;
  const ends = v.subscription?.endsAt;
  if (ends) {
    const left = Math.max(0, Math.ceil((Date.parse(ends) - Date.now()) / DAY_MS));
    return (
      <Hero label="Toʻlangan" value={`${uzDay(resultDay(ends))}gacha`} testId="active">
        <HeroMark />
        <p className="mt-1">Yana {left} kun. Oldindan toʻlasangiz, shu sanadan uzayadi.</p>
      </Hero>
    );
  }
  return (
    <Hero label="Hozirgi holat" value={full ? "Hamma dars ochiq" : "Toʻlanmagan"} testId="billing-status">
      <HeroMark />
      <p className="mt-1">Davomat va natijalar har doim koʻrinadi.</p>
    </Hero>
  );
}

/** O'quvchining to'lovi (R-04, ilova-11): naqd (BR-B09) yoki karta */
export function StudentBilling() {
  const base = billingBase();
  useBackButton("/profile");
  const billing = useBilling(base);
  if (billing.error) return <ErrorState message={billing.error.message} onRetry={() => billing.refetch()} />;
  const v = billing.data;
  return (
    <PageScreen title="Toʻlov">
      {!v ? (
        <Skeleton className="mx-4 h-64" />
      ) : (
        <>
          <Status v={v} />
          <CashBox plans={v.plans} />
          <CardPay v={v} base={base} later={!v.subscription} />
          <PaymentHistory payments={v.payments} base={base} parent={false} />
        </>
      )}
    </PageScreen>
  );
}
