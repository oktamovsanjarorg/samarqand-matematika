import { formatSum, type SalaryMonth } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { tashkentToday } from "../../lib/groups";
import { EmptyState, ErrorState, SkeletonList } from "../ui";
import { SalaryItem } from "./SalaryItem";

export const useSalaries = (month: string) =>
  useQuery({
    queryKey: ["salaries", month],
    queryFn: () => api.get<SalaryMonth>(`/admin/salaries?month=${month}`),
    enabled: /^\d{4}-\d{2}$/.test(month),
  });

/**
 * t1218: shogirdlar (yordamchilar) oyligi: oy tanlanadi, har biriga belgilangan summa va "chiqarildi" belgisi.
 * Chiqarilgan oylik tushum kartasida xarajat sifatida ayriladi. Faqat ustozda (server ham tekshiradi)
 */
export function SalariesSection() {
  const current = tashkentToday().slice(0, 7);
  const [month, setMonth] = useState(current);
  const q = useSalaries(month);
  return (
    <section className="space-y-3 bg-section px-4 py-3.5 md:rounded-block">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sub text-hint">Oy boʻyicha hisob: belgilangan summa va toʻlanganlar</p>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          aria-label="Oy"
          className="min-h-11 rounded-xl border border-hint/25 bg-section px-3 text-sm"
        />
      </div>
      {q.isPending && <SkeletonList rows={2} />}
      {q.error && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && (
        <>
          <p data-testid="salary-totals" className="text-sm">
            Chiqarildi: <b className="tabular-nums">{formatSum(q.data.paidUzs)} soʻm</b>
            {q.data.dueUzs > 0 && (
              <span className="text-hint"> · qoldi: {formatSum(q.data.dueUzs)} soʻm</span>
            )}
          </p>
          {q.data.rows.length ? (
            <ul className="space-y-2">
              {q.data.rows.map((r) => (
                <SalaryItem key={r.staffId} r={r} month={month} />
              ))}
            </ul>
          ) : (
            <EmptyState title="Yordamchi yoʻq" hint="Avval Sozlamalar → Yordamchilar'da qoʻshing" />
          )}
        </>
      )}
    </section>
  );
}
