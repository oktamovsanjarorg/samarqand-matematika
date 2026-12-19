import { formatSum, type SalaryPaid, type StaffCard } from "@samarqand/shared";
import { Block, List, Row, Tag } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { monthsBetween, monthTitle } from "../../lib/months";
import { FixedSalary, PaidLine, PayForm } from "./SalaryForms";

interface Props {
  c: StaffCard;
  /** Hozirgi oy (YYYY-MM) */
  current: string;
  /** Chiqariladigan oy */
  month: string;
  onMonth: (m: string) => void;
}

function monthValue(paid: SalaryPaid | undefined, month: string, current: string) {
  if (paid) return <Tag tone="ok">{`${formatSum(paid.amountUzs)} soʻm`}</Tag>;
  return month === current ? <Tag tone="warn">kutilmoqda</Tag> : <Tag tone="bad">toʻlanmagan</Tag>;
}

/** "Oylik": belgilangan summa, tanlangan oy uchun chiqarish va oylar bo'yicha to'landi/to'lanmadi */
export function StaffSalary({ c, current, month, onMonth }: Props) {
  const id = c.staff.id;
  const history = useQuery({
    queryKey: ["staff-card", id, "salaries"],
    queryFn: () => api.get<SalaryPaid[]>(`/admin/staff/${id}/salaries`),
  });
  const paidBy = new Map(history.data?.map((p) => [p.month, p]));
  const paid = paidBy.get(month);
  return (
    <>
      <Block title="Belgilangan oylik">
        <FixedSalary key={c.salaryUzs ?? "-"} staffId={id} salaryUzs={c.salaryUzs} />
      </Block>
      <Block title={`Oylik chiqarish: ${monthTitle(month)}`} testId="salary-pay">
        {paid ? (
          <PaidLine p={paid} />
        ) : (
          <PayForm
            key={`${month}-${c.salaryUzs ?? "-"}`}
            staffId={id}
            month={month}
            salaryUzs={c.salaryUzs}
          />
        )}
      </Block>
      <Block title="Oylar" flush>
        <List label="Oylar boʻyicha oylik">
          {monthsBetween(c.since, current).map((m) => (
            <Row
              key={m}
              testId="salary-month"
              title={monthTitle(m)}
              sub={(paidBy.get(m) && `${paidBy.get(m)?.note ?? ""}`.trim()) || undefined}
              value={monthValue(paidBy.get(m), m, current)}
              active={m === month}
              onClick={() => onMonth(m)}
            />
          ))}
        </List>
      </Block>
    </>
  );
}
