import { formatSum, type BillingView } from "@samarqand/shared";
import { Block, Hero, List, Note, Row } from "@samarqand/ui";
import { ChevronDown, ChevronRight, CreditCard } from "lucide-react";
import { useState } from "react";
import { useBackButton } from "../../hooks/useBackButton";
import { billingBase, useBilling } from "../../lib/billing";
import { formatDay } from "../../lib/me";
import { useChildren } from "../../lib/parent";
import { uzDate } from "../../lib/time";
import { PaymentHistory } from "../billing/PaymentHistory";
import { ReceiptForm } from "../billing/ReceiptForm";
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
        ends ? `${uzDate(`2000-${month}-${day}`)}gacha toʻlangan` : full ? "Hamma dars ochiq" : "Toʻlanmagan"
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

/** Karta yo'li bosilganda ochiladi: ko'pchilik naqd to'laydi (BR-B09) */
function Card({ v, base }: { v: BillingView; base: string }) {
  const [open, setOpen] = useState(false);
  if (v.payments.some((p) => p.status === "PENDING"))
    return (
      <Block testId="pending">
        <Note>Chekingiz tekshirilmoqda. Tasdiqlansa, bot orqali xabar keladi.</Note>
      </Block>
    );
  if (!v.card || !v.plans.length) return null;
  const Arrow = open ? ChevronDown : ChevronRight;
  return (
    <>
      <Block flush>
        <List>
          <Row
            icon={<CreditCard size={20} aria-hidden />}
            title="Karta orqali toʻlash"
            sub="Pul oʻtkazib, chek rasmini yuborasiz"
            value={<Arrow size={18} className="text-hint" aria-hidden />}
            onClick={() => setOpen(!open)}
          />
        </List>
      </Block>
      {open && (
        <div className="px-4 md:px-0">
          <ReceiptForm view={v} base={base} />
        </div>
      )}
    </>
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
      <Card v={v} base={base} />
      <div className="px-4 empty:hidden md:px-0">
        <PaymentHistory payments={v.payments} base={base} parent />
      </div>
    </ParentScreen>
  );
}
