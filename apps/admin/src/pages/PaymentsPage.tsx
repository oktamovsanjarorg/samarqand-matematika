import {
  PAYMENT_STUDENT_FILTERS,
  paymentsHidden,
  type PaymentStudentFilter,
  type PaymentStudentRow,
} from "@samarqand/shared";
import { EmptyState, IconButton, Segment } from "@samarqand/ui";
import { Plus, X } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BackFrom } from "../components/BackNav";
import { CashSheet } from "../components/billing/CashSheet";
import { LongDebtors } from "../components/billing/LongDebtors";
import { IncomeCard } from "../components/billing/IncomeCard";
import { PaymentPicker } from "../components/billing/PaymentPicker";
import { PaymentsHero } from "../components/billing/PaymentsHero";
import { PaymentStudents, usePaymentStudents } from "../components/billing/PaymentStudents";
import { ReceiptQueue, usePayments } from "../components/billing/ReceiptQueue";
import { SearchBox } from "../components/SearchBox";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { usePermissions } from "../lib/permissions";
import { loadSession } from "../lib/session";

type Tab = "unpaid" | "paid" | "receipts";

/** ?view=cheklar (botdagi va bosh sahifadagi havola), ?filter=unpaid|paid|expiring; standart: qarzdorlar */
function useView() {
  const [params, setParams] = useSearchParams();
  const asked = params.get("filter") as PaymentStudentFilter;
  const filter: PaymentStudentFilter =
    PAYMENT_STUDENT_FILTERS.includes(asked) && asked !== "all" ? asked : "unpaid";
  const tab: Tab = params.get("view") === "cheklar" ? "receipts" : filter === "paid" ? "paid" : "unpaid";
  const go = (next: Tab | "expiring") =>
    setParams(next === "receipts" ? { view: "cheklar" } : { filter: next }, { replace: true });
  return { tab, filter, go };
}

const count = (n: number | undefined) => (n === undefined ? "" : ` ${n}`);

function Tabs({ value, onChange }: { value: Tab; onChange: (t: Tab) => void }) {
  const unpaid = usePaymentStudents("unpaid");
  const paid = usePaymentStudents("paid");
  const pending = usePayments("PENDING");
  return (
    <Segment
      label="Boʻlim"
      className="mx-4 md:mx-0 md:max-w-md"
      value={value}
      onChange={onChange}
      options={[
        { value: "unpaid", label: `Qarzdor${count(unpaid.data?.length)}` },
        { value: "paid", label: `Toʻlagan${count(paid.data?.length)}` },
        { value: "receipts", label: `Cheklar${count(pending.data?.length || undefined)}` },
      ]}
    />
  );
}

/**
 * t1218: to'lov statistikasi yashirin yordamchi (faqat naqd huquqi) ro'yxat va cheklarni ko'rmaydi: qidirib
 * naqd to'lov kiritadi, oxirgi to'lovlar va summalar ko'rsatilmaydi (server ham shunday qaytaradi)
 */
function CashOnly({ query }: { query: string }) {
  if (query) return <PaymentStudents filter="all" query={query} hidden />;
  return (
    <EmptyState
      title="Naqd toʻlov qabul qilish"
      hint="Oʻquvchini ismi yoki telefoni bilan qidiring va toʻlovni kiriting"
    />
  );
}

/** Qidiruv bo'lsa natija (holatdan qat'i nazar), aks holda tanlangan bo'lim */
function Content({ view, query }: { view: ReturnType<typeof useView>; query: string }) {
  if (paymentsHidden(usePermissions())) return <CashOnly query={query} />;
  if (query) return <PaymentStudents filter="all" query={query} />;
  return (
    <>
      <Tabs value={view.tab} onChange={view.go} />
      {view.tab !== "receipts" && view.filter === "expiring" && (
        <button
          type="button"
          onClick={() => view.go("unpaid")}
          className="tap mx-4 inline-flex min-h-[38px] w-fit items-center gap-1.5 rounded-full bg-brand px-3 text-sub font-semibold text-white md:mx-0"
        >
          Tugayotganlar <X size={14} aria-hidden="true" />
        </button>
      )}
      {view.filter === "unpaid" && view.tab === "unpaid" && <LongDebtors />}
      {view.tab === "receipts" ? <ReceiptQueue /> : <PaymentStudents filter={view.filter} query="" />}
    </>
  );
}

/**
 * To'lovlar (T-220, R-08 panel-10): tepada tushum (ustozga), keyin darhol qarzdorlar. Qidiruv holatdan qat'i
 * nazar hamma o'quvchidan topadi (naqd to'lov shu yerda, BR-B09); cheklar alohida bo'limda.
 */
export function PaymentsPage() {
  const view = useView();
  const teacher = loadSession()?.user.role === "TEACHER";
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim());
  const [picking, setPicking] = useState(false);
  const [cash, setCash] = useState<PaymentStudentRow | null>(null);
  return (
    <BackFrom label="Toʻlovlar">
      <Bleed>
        <PageHead title="Toʻlovlar">
          <IconButton label="Toʻlov kiritish" icon={<Plus size={22} />} onClick={() => setPicking(true)} />
        </PageHead>
        {/* BR-B05: pul statistikasi faqat ustozga (server ham tekshiradi) */}
        {teacher && <PaymentsHero />}
        <div className="px-4 md:px-0">
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder="Oʻquvchini qidiring: ism yoki telefon"
            label="Oʻquvchini qidirish"
          />
        </div>
        <Content view={view} query={query} />
        {teacher && (
          <div className="px-4 md:px-0">
            <IncomeCard />
          </div>
        )}
      </Bleed>
      <PaymentPicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(s) => {
          setPicking(false);
          setCash(s);
        }}
      />
      <CashSheet student={cash} onClose={() => setCash(null)} />
    </BackFrom>
  );
}
