import type { OfflineFindRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue } from "react";
import { Link } from "react-router-dom";
import { Badge, ErrorState, SkeletonList } from "../ui";
import { api } from "../../lib/api";
import { fmtDay, fmtScore } from "../../lib/offline";

/** T-267: o'quvchining barcha offline natijalari (ism yoki telefon bo'yicha) */
export function OfflineFind({ q }: { q: string }) {
  const query = useDeferredValue(q.trim());
  const found = useQuery({
    queryKey: ["offline", "find", query],
    queryFn: () => api.get<OfflineFindRow[]>(`/admin/offline-tests/find?q=${encodeURIComponent(query)}`),
  });
  if (found.isPending) return <SkeletonList rows={2} />;
  if (found.isError) return <ErrorState message={found.error.message} onRetry={() => found.refetch()} />;
  if (!found.data.length) return <p className="text-sm text-hint">Hech bir testda topilmadi</p>;
  return (
    <ul className="card divide-y divide-hint/10 p-0" data-testid="offline-found">
      {found.data.map((r) => (
        <li key={r.resultId}>
          <Link to={`/offline/${r.testId}`} className="tap flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{r.userName ?? r.name}</p>
              <p className="truncate text-xs text-hint">
                {r.title} · {fmtDay(r.date)} · {r.place}-oʻrin, {r.participants} kishidan
              </p>
            </div>
            <div className="text-right">
              <p className="font-bold tabular-nums text-brand">{`${fmtScore(r.score)}/${r.scaleMax}`}</p>
              {r.grade && <Badge tone="success">{r.grade}</Badge>}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
