import type { OfflineRankingRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { Trophy } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { downloadTable } from "../../lib/download";
import { rankingRows } from "../../lib/results-export";
import { ExportButton } from "../ExportButton";
import { fmtScore } from "../../lib/offline";
import { EmptyState, ErrorState, SkeletonList } from "../ui";
import { StudentLink } from "../BackNav";

const PERIODS = [
  { days: 30, label: "30 kun" },
  { days: 90, label: "90 kun" },
  { days: 365, label: "1 yil" },
  { days: 0, label: "Hammasi" },
] as const;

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

function Line({ r, i }: { r: OfflineRankingRow; i: number }) {
  return (
    <li>
      <StudentLink id={r.userId} className="tap flex items-center gap-3 py-2.5">
        <span className="w-7 text-center font-extrabold text-hint">
          {i < 3 ? <Trophy size={16} className="mx-auto text-accent" /> : i + 1}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{r.name}</p>
          <p className="text-xs text-hint">
            {r.groupName ?? "guruhsiz"} · {r.tests} ta test · eng yaxshisi {fmtScore(r.bestResult)}% ·
            oxirgisi {fmtScore(r.lastResult)}%
          </p>
        </div>
        <p className="font-bold tabular-nums text-brand">{fmtScore(r.avgResult)}%</p>
      </StudentLink>
    </li>
  );
}

/**
 * Offline testlar bo'yicha reyting: o'rtacha natija foizi (ball / eng ko'p ball), testlar soni, eng yaxshi va
 * oxirgi natija. T-310: hisob turi (oddiy yoki Rasch) har test yuklanayotganda tanlanadi, bu yerda emas
 */
export function OfflineRanking() {
  const [days, setDays] = useState<number>(90);
  const q = useQuery({
    queryKey: ["offline", "ranking", days],
    queryFn: () => api.get<OfflineRankingRow[]>(`/admin/offline-tests/ranking?days=${days}`),
  });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Chips
          label="Davr"
          items={PERIODS.map((p) => ({ key: p.days as number, label: p.label }))}
          value={days}
          onChange={setDays}
        />
        {!!q.data?.length && (
          <ExportButton
            onExport={(f) =>
              downloadTable(
                f,
                `Offline reyting ${PERIODS.find((p) => p.days === days)?.label ?? ""}`,
                rankingRows(q.data),
              )
            }
          />
        )}
      </div>
      {q.isPending && <SkeletonList rows={4} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data?.length === 0 && (
        <EmptyState title="Reyting uchun natija yoʻq" hint="Moslangan natijalar kerak" />
      )}
      {!!q.data?.length && (
        <ol className="card divide-y divide-hint/10" data-testid="offline-ranking">
          {q.data.map((r, i) => (
            <Line key={r.userId} r={r} i={i} />
          ))}
        </ol>
      )}
    </div>
  );
}
