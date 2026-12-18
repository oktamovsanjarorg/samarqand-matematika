import type { MonthStats } from "@samarqand/shared";
import { Segment } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AttendanceStats } from "../components/stats/AttendanceStats";
import { PaymentSection } from "../components/stats/PaymentSection";
import { StudyStats } from "../components/stats/StudyStats";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { EmptyState, ErrorState, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { tashkentToday } from "../lib/groups";
import { loadSession } from "../lib/session";

type Part = "tolov" | "oqish" | "davomat";
const LABELS: Record<Part, string> = { tolov: "Toʻlov", oqish: "Oʻqish", davomat: "Davomat" };

/** To'lovlar faqat ustozga (BR-B05): ustozda birinchi bo'lim, yordamchida yo'q */
const partsFor = (teacher: boolean): Part[] =>
  teacher ? ["tolov", "oqish", "davomat"] : ["oqish", "davomat"];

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
    <Bleed>
      <PageHead title="Statistika">
        <input
          type="month"
          value={month}
          max={current}
          onChange={(e) => setMonth(e.target.value)}
          aria-label="Oy"
          className="min-h-11 rounded-full bg-section px-3.5 text-sm font-semibold"
        />
      </PageHead>
      <Segment
        label="Statistika boʻlimlari"
        options={parts.map((value) => ({ value, label: LABELS[value] }))}
        value={part}
        onChange={choose}
        className="mx-4 md:mx-0"
      />
      {part === "tolov" ? <PaymentSection month={month} /> : <MonthPart part={part} month={month} />}
    </Bleed>
  );
}
