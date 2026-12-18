import type { StaffCard } from "@samarqand/shared";
import { Block, List, Row } from "@samarqand/ui";
import { GroupLink } from "../BackNav";
import { monthTitle } from "../../lib/months";

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-ctl bg-soft px-3 py-2.5">
      <p className="text-title tabular-nums">{n}</p>
      <p className="text-sub text-hint">{label}</p>
    </div>
  );
}

/** "Umumiy": tanlangan oyda nima qildi (davomat olgan darslari, tekshirgan ishlari) va qaysi guruhlarda */
export function StaffOverview({
  c,
  month,
  onMonth,
}: {
  c: StaffCard;
  month: string;
  onMonth: (m: string) => void;
}) {
  const a = c.activity;
  return (
    <>
      <Block
        title={`Ishi: ${monthTitle(month)}`}
        action={
          <input
            type="month"
            value={month}
            min={c.since}
            onChange={(e) => e.target.value && onMonth(e.target.value)}
            aria-label="Oy"
            className="min-h-10 rounded-ctl bg-soft px-3 text-sm"
          />
        }
      >
        <div className="grid grid-cols-3 gap-2" data-testid="staff-activity">
          <Stat n={a.lessons} label="dars" />
          <Stat n={a.marks} label="belgi" />
          <Stat n={a.reviewed} label="tekshirilgan" />
        </div>
      </Block>
      <Block title="Guruhlari" flush>
        {a.groups.length ? (
          <List label="Davomat olgan guruhlari">
            {a.groups.map((g) => (
              <Row
                key={g.id}
                title={
                  <GroupLink id={g.id} className="font-[550]">
                    {g.name}
                  </GroupLink>
                }
                value={<span className="text-hint">{g.lessons} dars</span>}
              />
            ))}
          </List>
        ) : (
          <p className="px-4 pb-3.5 text-hint">Bu oy davomat olmagan</p>
        )}
      </Block>
    </>
  );
}
