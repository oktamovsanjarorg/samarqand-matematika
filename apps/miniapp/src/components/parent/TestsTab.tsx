import type { ChildProgress, ChildSummary } from "@samarqand/shared";
import { Block, cx, EmptyState, List } from "@samarqand/ui";
import { shortMonth } from "./growth";
import { resultSub } from "./results";
import { TestRow } from "./TestRow";

/** Oylar bo'yicha o'rtacha (BR-PA02): natijasi bor oylar, oxirgisi ajratib ko'rsatiladi */
function MonthBars({ months }: { months: ChildProgress["months"] }) {
  const rows = months.flatMap((m) =>
    m.averagePercent === null ? [] : [{ start: m.start, value: m.averagePercent }],
  );
  if (!rows.length) return null;
  return (
    <Block title="Oylar boʻyicha oʻrtacha" testId="child-months">
      <ul className="flex items-end gap-2">
        {rows.map((m, i) => {
          const on = i === rows.length - 1;
          return (
            <li key={m.start} className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className={cx("text-sub font-bold tabular-nums", on ? "text-brand" : "text-hint")}>
                {m.value}%
              </span>
              <span
                aria-hidden="true"
                className={cx("w-full max-w-20 rounded-t-md", on ? "bg-brand" : "bg-brand/25")}
                style={{ height: Math.max(3, m.value) }}
              />
              <span className="text-cap font-normal text-hint">{shortMonth(m.start)}</span>
            </li>
          );
        })}
      </ul>
    </Block>
  );
}

/** "Testlar": hamma turdagi natija bitta ro'yxatda, yangisi birinchi */
export function TestsTab({ s, d }: { s: ChildSummary; d: ChildProgress }) {
  if (!d.results.length)
    return (
      <EmptyState
        title="Hali test natijasi yoʻq"
        hint="Farzandingiz test topshirgach yoki ustoz natijani eʼlon qilgach shu yerda chiqadi."
      />
    );
  return (
    <div className="flex flex-col gap-2.5" data-testid="child-results">
      <MonthBars months={d.months} />
      <Block title="Hamma testlar" flush>
        <List>
          {d.results.map((r) => (
            <TestRow key={r.key} r={r} sub={resultSub(r, s)} />
          ))}
        </List>
      </Block>
    </div>
  );
}
