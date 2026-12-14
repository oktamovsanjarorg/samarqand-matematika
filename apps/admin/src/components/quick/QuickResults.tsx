import type { AdminQuickResults, QuickExpected } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { downloadTable } from "../../lib/download";
import { quickRows } from "../../lib/results-export";
import { ExportButton } from "../ExportButton";
import { EmptyState, ErrorState, SkeletonList } from "../ui";

const fmt = (n: number | null) => (n === null ? "—" : String(n).replace(".", ","));
const expectedText = (k: QuickExpected | null) =>
  !k
    ? "—"
    : k.t === "void"
      ? "bekor"
      : k.t === "choice"
        ? k.v.join("/").toUpperCase()
        : k.t === "text"
          ? k.v[0]
          : k.v;

/** Natijalar va savol tahlili (T-340): qaysi savolni ko'pchilik xato qildi, qaysi javobni tanladi */
export function QuickResults({ id, title }: { id: string; title: string }) {
  const r = useQuery({
    queryKey: ["quick-results", id],
    queryFn: () => api.get<AdminQuickResults>(`/admin/quick-tests/${id}/results`),
  });
  if (r.isPending) return <SkeletonList rows={3} />;
  if (r.isError) return <ErrorState message={r.error.message} onRetry={() => r.refetch()} />;
  const { rows, average, items } = r.data;
  if (!rows.length)
    return <EmptyState title="Hali hech kim topshirmagan" hint="Natijalar shu yerda chiqadi" />;
  const done = rows.filter((x) => x.submittedAt).length;
  const hard = [...items].sort((a, b) => a.correctPct - b.correctPct).slice(0, 10);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 text-sm">
          <b>{done}</b> ta topshirdi{rows.length > done ? `, ${rows.length - done} ta jarayonda` : ""} ·
          oʻrtacha <b>{fmt(average)}</b>
          {rows[0]?.maxScore ? ` / ${fmt(rows[0].maxScore)}` : ""}
        </p>
        <ExportButton onExport={(f) => downloadTable(f, title, quickRows(rows))} />
      </div>
      <ol className="divide-y divide-hint/15 rounded-xl border border-hint/15" aria-label="Natijalar">
        {rows.map((x) => (
          <li
            key={x.attemptId}
            className="flex items-center gap-3 px-3 py-2.5 text-sm"
            data-testid="quick-result"
          >
            <span className="w-6 text-right font-bold text-hint">{x.rank ?? "…"}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{x.name}</span>
              <span className="block text-xs text-hint">
                {x.groupName ?? "Guruhsiz"} · ✓ {x.correct} · ✗ {x.wrong} · bo‘sh {x.blank}
              </span>
            </span>
            <span className="font-bold">{x.submittedAt ? fmt(x.score) : "jarayonda"}</span>
          </li>
        ))}
      </ol>
      <section className="space-y-2">
        <h3 className="font-bold">Eng qiyin savollar</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {hard.map((it) => (
            <li key={it.q} className="rounded-xl bg-surface px-3 py-2 text-sm" data-testid="quick-item">
              <b>{it.q}-savol</b>: {it.correctPct}% toʻgʻri · javob {expectedText(it.expected)}
              {it.topWrong && (
                <span className="block text-xs text-hint">
                  Koʻp tanlangan xato: {it.topWrong.value.toUpperCase()} ({it.topWrong.count} ta)
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
