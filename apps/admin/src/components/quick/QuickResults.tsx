import type { AdminQuickResultRow } from "@samarqand/shared";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { downloadTable } from "../../lib/download";
import { fmtScore, RESULT_SORTS, sortRows, type ResultSort } from "../../lib/quick-results";
import { quickRows } from "../../lib/results-export";
import { ExportButton } from "../ExportButton";
import { Chip, EmptyState, ErrorState, SkeletonList } from "../ui";
import { QuickSheet } from "./QuickSheet";
import { useQuickResults } from "./useQuickResults";

function Row({ x, testId }: { x: AdminQuickResultRow; testId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <li data-testid="quick-result">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm"
      >
        <span className="w-6 text-right font-bold text-hint">{x.rank ?? "…"}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{x.name}</span>
          <span className="block text-xs text-hint">
            {x.groupName ?? "Guruhsiz"} · ✓ {x.correct} · ✗ {x.wrong} · boʻsh {x.blank}
          </span>
        </span>
        <span className="font-bold">{x.submittedAt ? fmtScore(x.score) : "jarayonda"}</span>
        <ChevronDown size={16} className={`shrink-0 text-hint ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-3 pb-3">
          <QuickSheet testId={testId} attemptId={x.attemptId} />
        </div>
      )}
    </li>
  );
}

/** Natijalar (T-340): saralash, qatorni bosganda o'quvchining javob varaqasi */
export function QuickResults({ id, title }: { id: string; title: string }) {
  const r = useQuickResults(id);
  const [sort, setSort] = useState<ResultSort>("score");
  if (r.isPending) return <SkeletonList rows={3} />;
  if (r.isError) return <ErrorState message={r.error.message} onRetry={() => r.refetch()} />;
  const { rows, average } = r.data;
  if (!rows.length)
    return <EmptyState title="Hali hech kim topshirmagan" hint="Natijalar shu yerda chiqadi" />;
  const done = rows.filter((x) => x.submittedAt).length;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 text-sm">
          <b>{done}</b> ta topshirdi{rows.length > done ? `, ${rows.length - done} ta jarayonda` : ""} ·
          oʻrtacha <b>{fmtScore(average)}</b>
          {rows[0]?.maxScore ? ` / ${fmtScore(rows[0].maxScore)}` : ""}
        </p>
        <ExportButton onExport={(f) => downloadTable(f, title, quickRows(rows))} />
      </div>
      <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Saralash">
        {RESULT_SORTS.map((s) => (
          <Chip key={s.id} on={sort === s.id} onClick={() => setSort(s.id)}>
            {s.label}
          </Chip>
        ))}
      </div>
      <ol className="divide-y divide-hint/15 rounded-xl border border-hint/15" aria-label="Natijalar">
        {sortRows(rows, sort).map((x) => (
          <Row key={x.attemptId} x={x} testId={id} />
        ))}
      </ol>
      <p className="text-xs text-hint">Javob varaqasini koʻrish uchun oʻquvchini bosing</p>
    </div>
  );
}
