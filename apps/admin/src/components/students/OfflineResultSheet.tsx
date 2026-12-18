import type { StudentOfflineDetail, StudentOfflineResult } from "@samarqand/shared";
import { Sheet } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { fmtDay, fmtScore } from "../../lib/offline";
import { ErrorState, SkeletonList } from "../ui";
import { ResultBody } from "../offline/ResultCard";

/** Kartadagi offline natija: o'quvchiga ko'rinadigan batafsil natija (har savol, bo'limlar), xodimga ham shu */
export function OfflineResultSheet(p: { userId: string; row: StudentOfflineResult; onClose: () => void }) {
  const { row } = p;
  const q = useQuery({
    queryKey: ["student-offline", p.userId, row.id],
    queryFn: () => api.get<StudentOfflineDetail>(`/admin/students/${p.userId}/offline-results/${row.id}`),
  });
  const d = q.data;
  return (
    <Sheet open onClose={p.onClose} title={row.title} testId="offline-sheet">
      <p className="-mt-2 text-sm text-hint">
        {fmtDay(row.date)} · {row.place}/{row.participants}-oʻrin
        {d ? ` · oʻrtacha ${fmtScore(d.avgPercent)}%` : ""}
      </p>
      {q.isPending && <SkeletonList rows={2} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {d && (
        <>
          <ResultBody view={d} />
          <p className="text-sm text-hint" data-testid="offline-counts">
            {d.correct} toʻgʻri · {d.wrong} xato · {d.blank} boʻsh
          </p>
        </>
      )}
      <button type="button" onClick={p.onClose} className="tap min-h-btn w-full font-semibold text-link">
        Yopish
      </button>
    </Sheet>
  );
}
