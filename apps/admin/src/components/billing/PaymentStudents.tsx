import { formatSum, type PaymentStudentFilter, type PaymentStudentRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useDeferredValue, useState, type RefObject } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { StudentLink } from "../BackNav";
import { MemberPay } from "../groups/MemberPay";
import { Avatar, EmptyState, ErrorState, SkeletonList } from "../ui";
import { ListBar } from "../SortMenu";
import { useSort } from "../../lib/sort";
import { PAY_STUDENT_SORTS } from "../../lib/sorts";

const FILTERS: Record<PaymentStudentFilter, string> = {
  all: "Hammasi",
  unpaid: "Toʻlamagan",
  expiring: "Tugayapti",
  paid: "Toʻlagan",
};
const EMPTY: Record<PaymentStudentFilter, string> = {
  all: "Qabul qilingan oʻquvchi topilmadi",
  unpaid: "Hamma toʻlagan",
  expiring: "Yaqin kunlarda obunasi tugaydigan oʻquvchi yoʻq",
  paid: "Faol obunasi bor oʻquvchi topilmadi",
};
const METHOD = { CASH: "naqd", CARD: "karta" } as const;

function FilterTabs(p: { value: PaymentStudentFilter; onChange: (f: PaymentStudentFilter) => void }) {
  return (
    <div className="flex max-w-full overflow-x-auto rounded-xl bg-section p-1" role="tablist">
      {(Object.keys(FILTERS) as PaymentStudentFilter[]).map((f) => (
        <button
          key={f}
          type="button"
          role="tab"
          aria-selected={p.value === f}
          onClick={() => p.onChange(f)}
          className={`min-h-10 shrink-0 rounded-lg px-3 text-sm font-semibold ${p.value === f ? "bg-brand text-white" : "text-hint"}`}
        >
          {FILTERS[f]}
        </button>
      ))}
    </div>
  );
}

function Row({ s }: { s: PaymentStudentRow }) {
  const last = s.lastPayment;
  return (
    <li className="flex flex-wrap items-center gap-2 py-2 text-sm" data-testid="pay-student">
      <Avatar name={s.name} small />
      <div className="min-w-0 flex-1">
        <StudentLink id={s.id} className="font-semibold text-link hover:underline">
          {s.name}
        </StudentLink>
        <p className="text-xs text-hint">
          {[s.groupName ?? "Guruhsiz", s.phone].filter(Boolean).join(" · ")}
        </p>
        {last && (
          <p className="text-xs text-hint">
            Oxirgi toʻlov: {formatDate(last.at).slice(0, 10)},{" "}
            <span className="whitespace-nowrap">{formatSum(last.amountUzs)} soʻm</span> {METHOD[last.method]}
          </p>
        )}
      </div>
      <MemberPay id={s.id} name={s.name} paidUntil={s.paidUntil} />
    </li>
  );
}

/**
 * To'lovlar sahifasidagi o'quvchilar (T-220): qidiruv, obuna bo'yicha filtr, har qatorda naqd to'lov
 * kiritish (BR-B09). Ro'yxat "payments" kaliti ostida: to'lov kiritilgach o'zi yangilanadi.
 */
export function PaymentStudents({
  searchRef,
  filter,
  onFilter,
}: {
  searchRef: RefObject<HTMLInputElement>;
  filter: PaymentStudentFilter;
  onFilter: (f: PaymentStudentFilter) => void;
}) {
  const [q, setQ] = useState("");
  const sort = useSort("payment-students", PAY_STUDENT_SORTS);
  const query = useDeferredValue(q.trim());
  const list = useQuery({
    queryKey: ["payments", "students", filter, query],
    queryFn: () =>
      api.get<PaymentStudentRow[]>(
        `/admin/payments/students?filter=${filter}&q=${encodeURIComponent(query)}`,
      ),
  });
  return (
    <div className="space-y-3">
      <FilterTabs value={filter} onChange={onFilter} />
      <ListBar sort={sort}>
        <label className="flex min-h-11 items-center gap-2 rounded-xl border border-hint/25 bg-section px-3">
          <Search size={16} className="text-hint" />
          <input
            ref={searchRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Oʻquvchini qidiring: ism yoki telefon"
            aria-label="Oʻquvchini qidirish"
            className="w-full bg-transparent text-sm outline-none"
          />
        </label>
      </ListBar>
      {list.isPending && <SkeletonList />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && <EmptyState title={query ? "Hech kim topilmadi" : EMPTY[filter]} />}
      {!!list.data?.length && (
        <>
          <p className="text-xs text-hint">{list.data.length} ta oʻquvchi</p>
          <ul className="card divide-y divide-hint/10 py-0">
            {sort.apply(list.data).map((s) => (
              <Row key={s.id} s={s} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
