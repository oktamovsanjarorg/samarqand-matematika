import type { OfflineRankingRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { fmtScore } from "../../lib/offline";
import { EmptyState, ErrorState, SkeletonList } from "../ui";
import { StudentLink } from "../BackNav";

const PERIODS = [
  { days: 30, label: "30 kun" },
  { days: 90, label: "90 kun" },
  { days: 365, label: "1 yil" },
  { days: 0, label: "Hammasi" },
] as const;

type Mode = "rasch" | "plain";
const MODES: { key: Mode; label: string }[] = [
  { key: "rasch", label: "Rasch boʻyicha" },
  { key: "plain", label: "Oddiy (toʻgʻri javoblar)" },
];

/** T-285: Rasch balli yoki oddiy hisob (o'rtacha to'g'ri javoblar soni) bo'yicha tartib */
const sorted = (rows: OfflineRankingRow[], mode: Mode) =>
  mode === "rasch"
    ? rows
    : [...rows].sort(
        (a, b) => b.avgCorrect - a.avgCorrect || b.avgPercent - a.avgPercent || b.tests - a.tests,
      );

function Chips<T extends string | number>(p: {
  label: string;
  items: readonly { key: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={p.label}>
      {p.items.map((it) => (
        <button
          key={it.key}
          type="button"
          aria-pressed={p.value === it.key}
          onClick={() => p.onChange(it.key)}
          className={`min-h-9 rounded-full px-3 text-sm font-semibold ${p.value === it.key ? "bg-brand text-white" : "bg-section text-hint"}`}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

function Line({ r, i, mode }: { r: OfflineRankingRow; i: number; mode: Mode }) {
  const rasch = mode === "rasch";
  return (
    <li>
      <StudentLink id={r.userId} className="tap flex items-center gap-3 py-2.5">
        <span className="w-7 text-center font-extrabold text-hint">
          {i < 3 ? <Trophy size={16} className="mx-auto text-accent" /> : i + 1}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{r.name}</p>
          <p className="text-xs text-hint">
            {r.groupName ?? "guruhsiz"} · {r.tests} ta test ·{" "}
            {rasch
              ? `eng yaxshisi ${fmtScore(r.best)} · oxirgisi ${fmtScore(r.last)}`
              : `eng koʻpi ${r.bestCorrect} ta toʻgʻri`}
          </p>
        </div>
        <div className="text-right">
          <p className="font-bold tabular-nums text-brand">
            {rasch ? fmtScore(r.avgScore) : `${fmtScore(r.avgCorrect)} ta`}
          </p>
          <p className="text-xs text-hint">{fmtScore(r.avgPercent)}%</p>
        </div>
      </StudentLink>
    </li>
  );
}

/** Offline testlar bo'yicha reyting: Rasch yoki oddiy hisob, testlar soni, eng yaxshi va oxirgi natija */
export function OfflineRanking() {
  const [days, setDays] = useState<number>(90);
  const [mode, setMode] = useState<Mode>("rasch");
  const q = useQuery({
    queryKey: ["offline", "ranking", days],
    queryFn: () => api.get<OfflineRankingRow[]>(`/admin/offline-tests/ranking?days=${days}`),
  });
  return (
    <div className="space-y-3">
      <Chips label="Hisob" items={MODES} value={mode} onChange={setMode} />
      <Chips
        label="Davr"
        items={PERIODS.map((p) => ({ key: p.days as number, label: p.label }))}
        value={days}
        onChange={setDays}
      />
      {q.isPending && <SkeletonList rows={4} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data?.length === 0 && (
        <EmptyState title="Reyting uchun natija yoʻq" hint="Moslangan natijalar kerak" />
      )}
      {!!q.data?.length && (
        <ol className="card divide-y divide-hint/10" data-testid="offline-ranking">
          {sorted(q.data, mode).map((r, i) => (
            <Line key={r.userId} r={r} i={i} mode={mode} />
          ))}
        </ol>
      )}
    </div>
  );
}
