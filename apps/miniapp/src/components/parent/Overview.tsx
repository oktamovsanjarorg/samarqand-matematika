import type { ChildProgress, ChildSummary } from "@samarqand/shared";
import { Block, List } from "@samarqand/ui";
import { MonthBlock } from "./MonthBlock";
import { OpenTests } from "./OpenTests";
import { PaymentBlock } from "./PaymentBlock";
import { lastSub } from "./results";
import { TestRow } from "./TestRow";

/** Kuchsiz mavzu: ota-ona nimaga e'tibor berishi kerak */
function Weak({ rows }: { rows: ChildSummary["weak"] }) {
  if (!rows.length) return null;
  return (
    <Block title="Nimaga eʼtibor berish kerak">
      {rows.slice(0, 3).map((w) => (
        <p key={w.topicTitle}>
          {w.topicTitle}ni takrorlash kerak: {w.total} ta savoldan {w.percent}% toʻgʻri.
        </p>
      ))}
    </Block>
  );
}

/** "Umumiy": ochiq testlar, shu oy, oxirgi test, to'lov va kuchsiz mavzular */
export function Overview({ s, d, studentId }: { s: ChildSummary; d?: ChildProgress; studentId: string }) {
  const last = d?.results[0];
  return (
    <>
      <OpenTests rows={s.open} />
      {!s.access.full && <PaymentBlock a={s.access} studentId={studentId} />}
      {d ? <MonthBlock d={d} /> : <div className="skeleton h-32" aria-busy="true" />}
      {last && (
        <Block title="Oxirgi test" flush testId="child-last-test">
          <List>
            <TestRow r={last} sub={lastSub(d.results, s)} />
          </List>
        </Block>
      )}
      {s.access.full && <PaymentBlock a={s.access} studentId={studentId} />}
      <Weak rows={s.weak} />
    </>
  );
}
