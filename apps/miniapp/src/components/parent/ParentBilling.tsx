import { formatSum, type BillingView } from "@samarqand/shared";
import { Block, Hero } from "@samarqand/ui";
import { useBackButton } from "../../hooks/useBackButton";
import { billingBase, useBilling } from "../../lib/billing";
import { formatDay } from "../../lib/me";
import { useChildren } from "../../lib/parent";
import { uzDay } from "../../lib/today";
import { PaymentHistory } from "../billing/PaymentHistory";
import { CardPay } from "../billing/CardPay";
import { ErrorState } from "../states";
import { useChildSummary } from "./Child";
import { Loading, ParentScreen } from "./ParentScreen";
import { Truss } from "./Truss";

const DAY_MS = 86_400_000;

/** Obuna holati bitta javobda: qachongacha to'langan va keyingi oy narxi */
function Status({ v, full }: { v: BillingView; full: boolean }) {
  const price = v.plans[0]?.priceUzs;
  const ends = v.subscription?.endsAt;
  const left = ends ? Math.max(0, Math.ceil((Date.parse(ends) - Date.now()) / DAY_MS)) : 0;
  const [day, month] = ends ? formatDay(ends).split(".") : [];
  return (
    <Hero
      testId={ends ? "active" : "billing-status"}
      label={ends ? `${left} kundan keyin tugaydi` : "Hozirgi holat"}
      value={
        ends ? `${uzDay(`2000-${month}-${day}`)}gacha toʻlangan` : full ? "Hamma dars ochiq" : "Toʻlanmagan"
      }
    >
      <Truss width={170} className="pointer-events-none absolute -bottom-6 -right-3 opacity-15" />
      {price !== undefined && <p className="relative mt-1">Keyingi oy: {formatSum(price)} soʻm</p>}
    </Hero>
  );
}

function Cash({ v }: { v: BillingView }) {
  return (
    <Block title="Naqd" testId="cash">
      <p>
        Pulni ustozga bering yoki farzandingizdan yuboring. Ustoz kiritgan zahoti shu yerda va botda
        koʻrinadi.
      </p>
      {v.plans.map((p) => (
        <p key={p.id} className="mt-2 flex justify-between gap-3">
          <span className="min-w-0 text-hint">
            {p.name}, {p.durationDays} kun
          </span>
          <b className="shrink-0">{formatSum(p.priceUzs)} soʻm</b>
        </p>
      ))}
    </Block>
  );
}

/** Farzand uchun to'lov (T-121, BR-B07): naqd (BR-B09) yoki karta */
export function ParentBilling({ studentId }: { studentId: string }) {
  const base = billingBase(studentId);
  useBackButton("/");
  const billing = useBilling(base);
  const full = useChildSummary(studentId).data?.access.full ?? false;
  const name = useChildren().data?.find((c) => c.studentId === studentId)?.name;
  if (billing.error) return <ErrorState message={billing.error.message} onRetry={() => billing.refetch()} />;
  if (!billing.data) return <Loading />;
  const v = billing.data;
  return (
    <ParentScreen>
      <header className="px-4 pt-4">
        <h1 className="text-title">Toʻlov</h1>
        {name && <p className="text-sub text-hint">{name}</p>}
      </header>
      <Status v={v} full={full} />
      <Cash v={v} />
      <CardPay v={v} base={base} />
      <PaymentHistory payments={v.payments} base={base} parent />
    </ParentScreen>
  );
}
