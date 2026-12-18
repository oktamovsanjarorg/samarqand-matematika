import type { AdminQuickSheet, QuickState } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { expectedText } from "../../lib/quick-results";
import { ErrorState, SkeletonList } from "../ui";
import { DraftPanel } from "./DraftPanel";

const STATE: Record<QuickState, { cls: string; label: string }> = {
  correct: { cls: "bg-success/10 text-success", label: "toʻgʻri" },
  wrong: { cls: "bg-danger/10 text-danger", label: "xato" },
  blank: { cls: "bg-hint/10 text-hint", label: "boʻsh" },
  void: { cls: "bg-accent/10 text-accent", label: "bekor qilingan" },
};

/** O'quvchi javob varaqasi (T-340): har savol, uning javobi va kalit (joriy kalit bo'yicha) */
export function QuickSheet({ testId, attemptId }: { testId: string; attemptId: string }) {
  const r = useQuery({
    queryKey: ["quick-sheet", testId, attemptId],
    queryFn: () => api.get<AdminQuickSheet>(`/admin/quick-tests/${testId}/attempts/${attemptId}`),
  });
  if (r.isPending) return <SkeletonList rows={2} />;
  if (r.isError) return <ErrorState message={r.error.message} onRetry={() => r.refetch()} />;
  return (
    <div className="space-y-3">
      <SheetGrid r={r.data} />
      <DraftPanel testId={testId} attemptId={attemptId} draft={r.data.draft} />
    </div>
  );
}

function SheetGrid({ r }: { r: AdminQuickSheet }) {
  return (
    <ol
      className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-5"
      aria-label={`${r.name}: javob varaqasi`}
    >
      {r.rows.map((x) => {
        const s = STATE[x.state];
        return (
          <li
            key={x.q}
            className={`rounded-lg px-2 py-1.5 text-xs ${s.cls}`}
            data-testid="sheet-item"
            aria-label={`${x.q}-savol: ${s.label}`}
          >
            <b>{x.q}.</b> <span className="font-bold">{x.yours ? x.yours.toUpperCase() : "—"}</span>
            {x.state === "wrong" || x.state === "blank" ? (
              <span className="text-hint"> · kalit {expectedText(x.expected)}</span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
