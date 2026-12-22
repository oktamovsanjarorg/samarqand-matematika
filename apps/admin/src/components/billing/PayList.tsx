import type { PaymentStudentRow } from "@samarqand/shared";
import { Block, MultiChips } from "@samarqand/ui";
import { useState } from "react";
import { useSort } from "../../lib/sort";
import { PAY_STUDENT_SORTS } from "../../lib/sorts";
import { loadSession } from "../../lib/session";
import { SortMenu } from "../SortMenu";
import { ArchiveSheet } from "../students/ArchiveSheet";
import { CashSheet } from "./CashSheet";
import { DebtorSheet } from "./DebtorSheet";
import { PayRow } from "./PayRow";
import { RemindDebtors } from "./RemindDebtors";

const NO_GROUP = "Guruhsiz";
const groupOf = (s: PaymentStudentRow) => s.groupName ?? NO_GROUP;

/** T-361: qarzdorlarni guruh bo'yicha toraytirish (ro'yxatda borlaridan) */
function GroupPick(p: { rows: PaymentStudentRow[]; value: string[]; onChange: (g: string[]) => void }) {
  const names = [...new Set(p.rows.map(groupOf))].sort((a, b) => a.localeCompare(b));
  if (names.length < 2 && !p.value.length) return null;
  const options = names.map((n) => ({ value: n, label: n }));
  return (
    <MultiChips
      label="Guruh"
      allLabel="Hamma guruh"
      options={options}
      value={p.value}
      onChange={p.onChange}
    />
  );
}

/**
 * R-08 (panel-10): ro'yxat bloki; naqd to'lov va qarzdor bilan ishlash pastdan oynada.
 * t1218: `hidden` (to'lov statistikasi yashirin): faqat naqd to'lov, qarz ishlari va eslatmasiz
 */
export function PayList(props: { rows: PaymentStudentRow[]; debt: boolean; hidden?: boolean }) {
  const { rows, hidden } = props;
  const debt = props.debt && !hidden;
  const [group, setGroup] = useState<string[]>([]);
  const [cash, setCash] = useState<string | null>(null);
  const [follow, setFollow] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<PaymentStudentRow | null>(null);
  const teacher = loadSession()?.user.role === "TEACHER";
  const followed = rows.find((s) => s.id === follow) ?? null;
  // To'laganlarda "eng eski qarz" ma'nosiz: ular ism bo'yicha
  const sort = useSort(
    debt ? "payment-students" : "payment-paid",
    debt ? PAY_STUDENT_SORTS : PAY_STUDENT_SORTS.slice(1),
  );
  const shown = sort.apply(rows.filter((s) => !debt || !group.length || group.includes(groupOf(s))));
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
            <PayRow
              key={s.id}
              s={s}
              onCash={() => setCash(s.id)}
              {...(hidden ? {} : { onFollowUp: () => setFollow(s.id) })}
            />
          ))}
        </ul>
      </Block>
      {debt && <RemindDebtors rows={shown} />}
      <CashSheet student={target ?? null} onClose={() => setCash(null)} />
      <DebtorSheet
        student={followed}
        onClose={() => setFollow(null)}
        {...(teacher
          ? {
              onArchive: () => {
                setLeaving(followed);
                setFollow(null);
              },
            }
          : {})}
      />
      <ArchiveSheet students={leaving ? [leaving] : []} onClose={() => setLeaving(null)} />
    </>
  );
}
