import type { PaymentStudentRow } from "@samarqand/shared";
import { Block, Chips } from "@samarqand/ui";
import { useState } from "react";
import { useSort } from "../../lib/sort";
import { PAY_STUDENT_SORTS } from "../../lib/sorts";
import { SortMenu } from "../SortMenu";
import { CashSheet } from "./CashSheet";
import { DebtorSheet } from "./DebtorSheet";
import { PayRow } from "./PayRow";
import { RemindDebtors } from "./RemindDebtors";

const NO_GROUP = "Guruhsiz";
const groupOf = (s: PaymentStudentRow) => s.groupName ?? NO_GROUP;

/** T-361: qarzdorlarni guruh bo'yicha toraytirish (ro'yxatda borlaridan) */
function GroupPick(p: { rows: PaymentStudentRow[]; value: string; onChange: (g: string) => void }) {
  const names = [...new Set(p.rows.map(groupOf))].sort((a, b) => a.localeCompare(b));
  if (names.length < 2 && !p.value) return null;
  const options = [{ value: "", label: "Hamma guruh" }, ...names.map((n) => ({ value: n, label: n }))];
  return <Chips label="Guruh" options={options} value={p.value} onChange={p.onChange} />;
}

/** R-08 (panel-10): ro'yxat bloki; naqd to'lov va qarzdor bilan ishlash pastdan oynada */
export function PayList({ rows, debt }: { rows: PaymentStudentRow[]; debt: boolean }) {
  const [group, setGroup] = useState("");
  const [cash, setCash] = useState<string | null>(null);
  const [follow, setFollow] = useState<string | null>(null);
  // To'laganlarda "eng eski qarz" ma'nosiz: ular ism bo'yicha
  const sort = useSort(
    debt ? "payment-students" : "payment-paid",
    debt ? PAY_STUDENT_SORTS : PAY_STUDENT_SORTS.slice(1),
  );
  const shown = sort.apply(rows.filter((s) => !debt || !group || groupOf(s) === group));
  // Ro'yxat yangilansa oyna ham yangi ma'lumotni ko'rsatadi
  const target = rows.find((s) => s.id === cash);
  return (
    <>
      {debt && <GroupPick rows={rows} value={group} onChange={setGroup} />}
      <Block flush>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3">
          <p className="text-sub text-hint">{shown.length} ta oʻquvchi</p>
          <SortMenu sort={sort} />
        </div>
        <ul>
          {shown.map((s) => (
            <PayRow key={s.id} s={s} onCash={() => setCash(s.id)} onFollowUp={() => setFollow(s.id)} />
          ))}
        </ul>
      </Block>
      {debt && <RemindDebtors rows={shown} />}
      <CashSheet
        student={target ? { ...target, price: target.priceUzs } : null}
        onClose={() => setCash(null)}
      />
      <DebtorSheet student={rows.find((s) => s.id === follow) ?? null} onClose={() => setFollow(null)} />
    </>
  );
}
