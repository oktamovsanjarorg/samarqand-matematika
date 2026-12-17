import type { QuickItemStat } from "@samarqand/shared";
import { useState } from "react";
import { expectedText, sortItems, type StatSort } from "../../lib/quick-results";
import { Chip, EmptyState, ErrorState, SkeletonList } from "../ui";
import { useQuickResults } from "./useQuickResults";

const tone = (pct: number) => (pct >= 70 ? "bg-success" : pct >= 40 ? "bg-accent" : "bg-danger");

function Item({ it, done }: { it: QuickItemStat; done: number }) {
  const voided = it.expected?.t === "void";
  return (
    <li className="space-y-1 px-3 py-2.5 text-sm" data-testid="quick-item">
      <div className="flex items-baseline gap-2">
        <b className="w-14 shrink-0">{it.q}-savol</b>
        <span className="min-w-0 flex-1 truncate text-hint">javob {expectedText(it.expected)}</span>
        <b>{voided ? "—" : `${it.correctPct}%`}</b>
      </div>
      {!voided && (
        <div
          className="h-1.5 overflow-hidden rounded-full bg-hint/15"
          role="meter"
          aria-label={`${it.q}-savol toʻgʻri foizi`}
          aria-valuenow={it.correctPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className={`h-full ${tone(it.correctPct)}`} style={{ width: `${it.correctPct}%` }} />
        </div>
      )}
      <p className="text-xs text-hint">
        {voided ? "Savol bekor qilingan, hammaga ball" : `Boʻsh: ${done - it.answered}`}
        {it.topWrong &&
          ` · Koʻp tanlangan xato: ${it.topWrong.value.toUpperCase()} (${it.topWrong.count} ta)`}
      </p>
    </li>
  );
}

/** Statistika (T-340): har savol bo'yicha to'g'ri foizi va eng ko'p tanlangan xato javob */
export function QuickStats({ id }: { id: string }) {
  const r = useQuickResults(id);
  const [sort, setSort] = useState<StatSort>("hard");
  if (r.isPending) return <SkeletonList rows={3} />;
  if (r.isError) return <ErrorState message={r.error.message} onRetry={() => r.refetch()} />;
  const done = r.data.rows.filter((x) => x.submittedAt).length;
  if (!done) return <EmptyState title="Hali hech kim topshirmagan" hint="Statistika shu yerda chiqadi" />;
  return (
    <div className="space-y-3">
      <p className="text-sm">
        <b>{done}</b> ta topshirgan javobi boʻyicha
      </p>
      <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Tartib">
        <Chip on={sort === "hard"} onClick={() => setSort("hard")}>
          Eng qiyinidan
        </Chip>
        <Chip on={sort === "q"} onClick={() => setSort("q")}>
          Savol tartibida
        </Chip>
      </div>
      <ol
        className="divide-y divide-hint/15 rounded-xl border border-hint/15"
        aria-label="Savollar statistikasi"
      >
        {sortItems(r.data.items, sort).map((it) => (
          <Item key={it.q} it={it} done={done} />
        ))}
      </ol>
    </div>
  );
}
