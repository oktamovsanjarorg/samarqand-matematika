import { formatSum, type SalaryMonth } from "@samarqand/shared";
import { Avatar, Block, Tag } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { tashkentToday } from "../../lib/groups";
import { EmptyState, ErrorState, SkeletonList } from "../ui";

export const useSalaries = (month: string) =>
  useQuery({
    queryKey: ["salaries", month],
    queryFn: () => api.get<SalaryMonth>(`/admin/salaries?month=${month}`),
    enabled: /^\d{4}-\d{2}$/.test(month),
  });

/**
 * t1218: shogirdlar oyligi, oy bo'yicha qisqa hisob. Chiqarish va belgilangan summa har bir yordamchining
 * kartasida ("Oylik" bo'limi). Chiqarilgan oylik tushum kartasida xarajat sifatida ayriladi. Faqat ustozda
 */
export function SalariesSection() {
  const [month, setMonth] = useState(tashkentToday().slice(0, 7));
  const q = useSalaries(month);
  return (
    <>
      <Block
        title={`Chiqarildi: ${formatSum(q.data?.paidUzs ?? 0)} soʻm`}
        testId="salary-totals"
        action={
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            aria-label="Oy"
            className="min-h-10 rounded-ctl bg-soft px-3 text-sm"
          />
        }
      >
        <p className="text-sub text-hint">
          {q.data?.dueUzs
            ? `Qoldi: ${formatSum(q.data.dueUzs)} soʻm`
            : "Belgilangan oyliklar hammasi chiqarilgan"}
        </p>
      </Block>
      {q.isPending && <SkeletonList rows={2} />}
      {q.error && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data &&
        (q.data.rows.length ? (
          <Block flush>
            <ul aria-label="Shogirdlar oyligi">
              {q.data.rows.map((r) => (
                <li
                  key={r.staffId}
                  data-testid="salary"
                  className="relative first:before:hidden before:absolute before:left-[66px] before:right-0 before:top-0 before:h-px before:bg-line before:content-['']"
                >
                  <Link
                    to={`/settings/staff/${r.staffId}?tab=salary`}
                    className="tap flex min-h-row items-center gap-3 py-2.5 pl-4 pr-3"
                  >
                    <Avatar id={r.staffId} name={r.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-[550] leading-snug">{r.name}</span>
                      <span className="block text-sub text-hint">
                        {r.salaryUzs ? `${formatSum(r.salaryUzs)} soʻm oyiga` : "Oylik belgilanmagan"}
                      </span>
                    </span>
                    {r.paid ? <Tag tone="ok">toʻlandi</Tag> : r.active && <Tag tone="warn">kutilmoqda</Tag>}
                    <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-hint" />
                  </Link>
                </li>
              ))}
            </ul>
          </Block>
        ) : (
          <EmptyState title="Yordamchi yoʻq" hint="Avval Yordamchilar boʻlimida qoʻshing" />
        ))}
    </>
  );
}
