import type { MonthStats } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AttendanceStats } from "../components/stats/AttendanceStats";
import { PaymentSection } from "../components/stats/PaymentSection";
import { StudyStats } from "../components/stats/StudyStats";
import { EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { tashkentToday } from "../lib/groups";
import { loadSession } from "../lib/session";

type Part = "tolov" | "oqish" | "davomat";
const LABELS: Record<Part, string> = { tolov: "Toʻlovlar", oqish: "Oʻquv natijalari", davomat: "Davomat" };

/** To'lovlar faqat ustozga (BR-B05): ustozda birinchi bo'lim, yordamchida yo'q */
const partsFor = (teacher: boolean): Part[] =>
  teacher ? ["tolov", "oqish", "davomat"] : ["oqish", "davomat"];

function PartTabs(p: { parts: Part[]; value: Part; onChange: (v: Part) => void }) {
  return (
    <div className="max-w-full overflow-x-auto">
      <div
        className="flex w-max gap-1 rounded-xl bg-hint/10 p-1"
        role="tablist"
        aria-label="Statistika boʻlimlari"
      >
        {p.parts.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={p.value === t}
            onClick={() => p.onChange(t)}
            className={`min-h-10 whitespace-nowrap rounded-lg px-4 text-sm font-bold ${p.value === t ? "bg-section text-text shadow-sm" : "text-hint hover:text-text"}`}
          >
            {LABELS[t]}
          </button>
        ))}
      </div>
    </div>
  );
}

function MonthPart({ part, month }: { part: Exclude<Part, "tolov">; month: string }) {
  const q = useQuery({
    queryKey: ["stats", month],
    queryFn: () => api.get<MonthStats>(`/admin/stats?month=${month}`),
    enabled: /^\d{4}-\d{2}$/.test(month),
  });
  if (q.isPending) return <SkeletonList rows={3} />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  if (q.data.students.total === 0) return <EmptyState title="Hali oʻquvchi yoʻq" />;
  return part === "oqish" ? <StudyStats s={q.data} /> : <AttendanceStats s={q.data} month={month} />;
}

/**
 * Statistika (T-162, T-211, T-300): bo'limlarga ajratilgan. Ustozda birinchi "To'lovlar" (BR-B05),
 * keyin "O'quv natijalari" va "Davomat" (guruhlar va oylik jadval). Bo'lim manzilda: ?bolim=
 */
export function StatsPage() {
  const current = tashkentToday().slice(0, 7);
  const [month, setMonth] = useState(current);
  const [params, setParams] = useSearchParams();
  const parts = partsFor(loadSession()?.user.role === "TEACHER");
  const asked = params.get("bolim");
  const part = parts.find((p) => p === asked) ?? parts[0] ?? "oqish";
  const choose = (p: Part) => {
    const next = new URLSearchParams(params);
    next.set("bolim", p);
    setParams(next, { replace: true });
  };
  return (
    <div className="space-y-4">
      <PageTitle title="Statistika">
        <input
          type="month"
          value={month}
          max={current}
          onChange={(e) => setMonth(e.target.value)}
          aria-label="Oy"
          className="min-h-11 rounded-xl border border-hint/25 bg-section px-3 text-sm"
        />
      </PageTitle>
      <PartTabs parts={parts} value={part} onChange={choose} />
      {part === "tolov" ? <PaymentSection month={month} /> : <MonthPart part={part} month={month} />}
    </div>
  );
}
