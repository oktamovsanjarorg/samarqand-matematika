import type { OfflineRankingRow } from "@samarqand/shared";
import { Block, Chips, EmptyState, ErrorState, MultiChips } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { downloadTable } from "../../lib/download";
import { rankingRows } from "../../lib/results-export";
import { ExportButton } from "../ExportButton";
import { fmtScore } from "../../lib/offline";
import { SkeletonList } from "../ui";
import { StudentLink } from "../BackNav";

const PERIODS = [
  { value: "30", label: "30 kun" },
  { value: "90", label: "90 kun" },
  { value: "365", label: "1 yil" },
  { value: "0", label: "Hammasi" },
];

function Line({ r, i }: { r: OfflineRankingRow; i: number }) {
  return (
    <li className="border-t border-line first:border-t-0">
      <StudentLink id={r.userId} className="tap flex min-h-row items-center gap-3 px-4 py-2.5">
        <b className="w-6 text-brand">{i + 1}</b>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-[550]">{r.name}</span>
          <span className="block text-sub font-normal text-hint">
            {r.groupName ?? "guruhsiz"} · {r.tests} ta test · eng yaxshisi {fmtScore(r.bestResult)}% ·
            oxirgisi {fmtScore(r.lastResult)}%
          </span>
        </span>
        <b>{fmtScore(r.avgResult)}%</b>
      </StudentLink>
    </li>
  );
}

/** Guruh chiplari: reytingdagi guruhlardan (bitta bo'lsa ko'rinmaydi) */
function GroupChips(p: { rows: OfflineRankingRow[]; value: string[]; onChange: (v: string[]) => void }) {
  const names = [...new Set(p.rows.flatMap((r) => (r.groupName ? [r.groupName] : [])))].sort();
  if (names.length < 2) return null;
  return (
    <MultiChips
      label="Guruh"
      allLabel="Hamma guruh"
      options={names.map((n) => ({ value: n, label: n }))}
      value={p.value}
      onChange={p.onChange}
    />
  );
}

/**
 * Offline testlar bo'yicha reyting: o'rtacha natija foizi (ball / eng ko'p ball), testlar soni, eng yaxshi va
 * oxirgi natija. T-310: hisob turi (oddiy yoki Rasch) har test yuklanayotganda tanlanadi, bu yerda emas
 */
export function OfflineRanking() {
  const [days, setDays] = useState("90");
  const [group, setGroup] = useState<string[]>([]);
  const q = useQuery({
    queryKey: ["offline", "ranking", days],
    queryFn: () => api.get<OfflineRankingRow[]>(`/admin/offline-tests/ranking?days=${days}`),
  });
  const rows = (q.data ?? []).filter(
    (r) => !group.length || (r.groupName !== null && group.includes(r.groupName)),
  );
  const period = PERIODS.find((p) => p.value === days)?.label ?? "";
  return (
    <>
      <Chips label="Davr" options={PERIODS} value={days} onChange={setDays} />
      <GroupChips rows={q.data ?? []} value={group} onChange={setGroup} />
      {q.isPending && <SkeletonList rows={4} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && !rows.length && (
        <EmptyState title="Reyting uchun natija yoʻq" hint="Moslangan natijalar kerak" />
      )}
      {!!rows.length && (
        <Block
          title="Oʻrtacha natija boʻyicha"
          flush
          action={
            <ExportButton
              onExport={(f) => downloadTable(f, `Offline reyting ${period}`, rankingRows(rows))}
            />
          }
        >
          <ol data-testid="offline-ranking">
            {rows.map((r, i) => (
              <Line key={r.userId} r={r} i={i} />
            ))}
          </ol>
        </Block>
      )}
    </>
  );
}
