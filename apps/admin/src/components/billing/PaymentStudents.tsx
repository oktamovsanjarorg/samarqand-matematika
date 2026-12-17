import { formatSum, type PaymentStudentFilter, type PaymentStudentRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useDeferredValue, useState, type ReactNode, type RefObject } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { StudentLink } from "../BackNav";
import { MemberPay } from "../groups/MemberPay";
import { Avatar, EmptyState, ErrorState, SkeletonList } from "../ui";
import { Debtor } from "./Debtor";
import { RemindDebtors } from "./RemindDebtors";
import { ListBar } from "../SortMenu";
import { useSort } from "../../lib/sort";
import { PAY_STUDENT_SORTS } from "../../lib/sorts";

/** «Tugayapti» tabi yashirilgan (Sanjar, 2026-12-15): eski havola (?filter=expiring) hali ishlaydi */
const FILTERS: Partial<Record<PaymentStudentFilter, string>> = {
  all: "Hammasi",
  unpaid: "Toʻlamagan",
  paid: "Toʻlagan",
};
const EMPTY: Record<PaymentStudentFilter, string> = {
  all: "Guruhda oʻquvchi topilmadi",
  unpaid: "Hamma toʻlagan",
  expiring: "Yaqin kunlarda obunasi tugaydigan oʻquvchi yoʻq",
  paid: "Faol obunasi bor oʻquvchi topilmadi",
};
const METHOD = { CASH: "naqd", CARD: "karta" } as const;

function FilterTabs(p: { value: PaymentStudentFilter; onChange: (f: PaymentStudentFilter) => void }) {
  return (
    <div className="flex max-w-full overflow-x-auto rounded-xl bg-section p-1" role="tablist">
      {(Object.entries(FILTERS) as [PaymentStudentFilter, string][]).map(([f, label]) => (
        <button
          key={f}
          type="button"
          role="tab"
          aria-selected={p.value === f}
          onClick={() => p.onChange(f)}
          className={`min-h-10 shrink-0 rounded-lg px-3 text-sm font-semibold ${p.value === f ? "bg-brand text-white" : "text-hint"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * Telefonda (Sanjar skrinshoti, 2026-12-15): 1-qator — avatar va matn butun kenglikda (har biri bitta
 * qator), 2-qator — holat belgisi va «Naqd» matn ostida. `sm` dan kengda — hammasi bir qatorda.
 */
function Row({ s, debt }: { s: PaymentStudentRow; debt: boolean }) {
  const last = s.lastPayment;
  return (
    <li className="flex flex-wrap items-center gap-2 py-2 text-sm" data-testid="pay-student">
      <Avatar name={s.name} small />
      <div className="min-w-0 basis-[calc(100%-2.5rem)] sm:flex-1 sm:basis-0">
        <StudentLink id={s.id} className="block truncate font-semibold text-link hover:underline">
          {s.name}
        </StudentLink>
        <p className="truncate text-xs text-hint">
          {[s.groupName ?? "Guruhsiz", s.phone].filter(Boolean).join(" · ")}
        </p>
        {last && (
          <p className="truncate text-xs text-hint">
            Oxirgi toʻlov: {formatDate(last.at).slice(0, 10)}, {formatSum(last.amountUzs)} soʻm{" "}
            {METHOD[last.method]}
          </p>
        )}
      </div>
      <span aria-hidden className="w-8 shrink-0 sm:hidden" />
      <MemberPay id={s.id} name={s.name} paidUntil={s.paidUntil} />
      {debt && <Debtor s={s} />}
    </li>
  );
}

const NO_GROUP = "Guruhsiz";
const groupOf = (s: PaymentStudentRow) => s.groupName ?? NO_GROUP;

/** T-361: qarzdorlarni guruh bo'yicha ajratish (ro'yxatda borlaridan) */
function GroupPick(p: { rows: PaymentStudentRow[]; value: string; onChange: (g: string) => void }) {
  const names = [...new Set(p.rows.map(groupOf))].sort((a, b) => a.localeCompare(b));
  if (names.length < 2 && !p.value) return null;
  return (
    <select
      aria-label="Guruh"
      value={p.value}
      onChange={(e) => p.onChange(e.target.value)}
      className="min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm sm:w-auto"
    >
      <option value="">Hamma guruh</option>
      {names.map((n) => (
        <option key={n} value={n}>
          {n}
        </option>
      ))}
    </select>
  );
}

function Rows({ rows, debt, pick }: { rows: PaymentStudentRow[]; debt: boolean; pick: ReactNode }) {
  return (
    <>
      {pick}
      {debt && <RemindDebtors rows={rows} />}
      <p className="text-xs text-hint">{rows.length} ta oʻquvchi</p>
      <ul className="card divide-y divide-hint/10 py-0">
        {rows.map((s) => (
          <Row key={s.id} s={s} debt={debt} />
        ))}
      </ul>
    </>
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
  const [group, setGroup] = useState("");
  const debt = filter === "unpaid";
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
        <Rows
          rows={sort.apply(list.data.filter((s) => !debt || !group || groupOf(s) === group))}
          debt={debt}
          pick={debt && <GroupPick rows={list.data} value={group} onChange={setGroup} />}
        />
      )}
    </div>
  );
}
