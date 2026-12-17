import type { AdminOfflineTestRow } from "@samarqand/shared";
import { Block, cx, EmptyState, ErrorState } from "@samarqand/ui";
import { FileText } from "lucide-react";
import { useOfflineTests } from "../../lib/offline";
import { monthName } from "../today/date";
import { LinkRow } from "../today/LinkRow";
import { SkeletonList } from "../ui";

/** Test shu guruhga yozilganmi: ro'yxatda guruh nomlari vergul bilan keladi ("5-A, 5-B") */
export const forGroup = (rows: AdminOfflineTestRow[], name: string) =>
  rows.filter((t) => t.groupName?.split(", ").includes(name));

/** Oxirgi 3 oyning o'rtacha foizi (natijasi bor testlar bo'yicha), eskidan yangiga */
export function monthAverages(rows: AdminOfflineTestRow[]): { month: string; avg: number }[] {
  const by = new Map<string, number[]>();
  for (const t of rows) {
    if (t.avgPercent === null) continue;
    const m = t.date.slice(0, 7);
    by.set(m, [...(by.get(m) ?? []), t.avgPercent]);
  }
  return [...by]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-3)
    .map(([month, xs]) => ({ month, avg: Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) }));
}

function Averages({ months }: { months: { month: string; avg: number }[] }) {
  return (
    <Block title="Guruh oʻrtachasi">
      <div className="flex h-28 items-end gap-4" role="list" aria-label="Oylar boʻyicha oʻrtacha natija">
        {months.map((m, i) => (
          <div key={m.month} role="listitem" className="flex flex-1 flex-col items-center gap-1">
            <b className="text-sub">{m.avg}%</b>
            <div
              className={cx("w-full rounded-t-md", i === months.length - 1 ? "bg-brand" : "bg-track")}
              style={{ height: `${Math.max(4, m.avg * 0.7)}px` }}
            />
            <span className="text-cap text-hint">{monthName(m.month).slice(0, 3)}</span>
          </div>
        ))}
      </div>
    </Block>
  );
}

/** R-07 (panel-06, Natijalar): shu guruhga yozilgan qog'oz testlar va oylik o'rtacha. API o'zgarmaydi */
export function GroupResults({ name }: { name: string }) {
  const q = useOfflineTests();
  if (q.isPending) return <SkeletonList rows={3} />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  const tests = forGroup(q.data, name);
  if (!tests.length)
    return (
      <Block>
        <EmptyState
          title="Hali test yoʻq"
          hint="Qogʻozda olingan test shu guruhga yozilsa, natijasi shu yerda chiqadi"
        />
      </Block>
    );
  const months = monthAverages(tests);
  return (
    <>
      {months.length > 0 && <Averages months={months} />}
      <Block title="Testlar" flush testId="group-tests">
        <ul className="pb-1">
          {tests.map((t) => (
            <LinkRow
              key={t.id}
              to={`/offline/${t.id}`}
              icon={<FileText size={20} aria-hidden="true" />}
              title={t.title}
              sub={`${t.date.split("-").reverse().join(".")}, ${t.count} qatnashchi`}
              value={
                t.avgPercent !== null && (
                  <span className="shrink-0 font-[650]">{Math.round(t.avgPercent)}%</span>
                )
              }
            />
          ))}
        </ul>
      </Block>
    </>
  );
}
