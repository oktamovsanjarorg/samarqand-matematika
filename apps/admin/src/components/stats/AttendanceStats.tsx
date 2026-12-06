import type { MonthStats } from "@samarqand/shared";
import { Link, useSearchParams } from "react-router-dom";
import { activeGroups, useGroups } from "../../lib/groups";
import { AttendanceMonthReport } from "../groups/AttendanceMonth";
import { Chip } from "../ui";
import { StatCard } from "./StatCard";
import { percent } from "./StudyStats";

function Attendance({ a }: { a: MonthStats["attendance"] }) {
  return (
    <section className="card space-y-2" aria-label="Davomat guruhlar boʻyicha">
      <h2 className="font-bold">Davomat guruhlar boʻyicha</h2>
      {a.byGroup.length === 0 ? (
        <p className="text-sm text-hint">Bu oyda davomat olinmagan</p>
      ) : (
        <ul className="divide-y divide-hint/15 text-sm">
          {a.byGroup.map((g) => (
            <li key={g.groupId} className="flex items-center justify-between gap-2 py-2">
              <Link to={`/groups/${g.groupId}`} className="min-w-0 truncate font-semibold text-link">
                {g.name}
              </Link>
              <span className="shrink-0 tabular-nums text-hint">
                {g.days} kun · kelmagan {g.absent} · <b className="text-text">{percent(g.rate)}</b>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Guruh tanlovi: oylik jadval shu guruh uchun; tanlov manzilda (?group=), Davomat sahifasidan shu bilan keladi */
function GroupReport({ month }: { month: string }) {
  const groups = activeGroups(useGroups().data);
  const [params, setParams] = useSearchParams();
  const current = groups.find((g) => g.id === params.get("group")) ?? groups[0];
  if (!current) return null;
  const choose = (id: string) => {
    const next = new URLSearchParams(params);
    next.set("group", id);
    setParams(next, { replace: true });
  };
  return (
    <div className="space-y-2">
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Guruh">
        {groups.map((g) => (
          <Chip key={g.id} on={g.id === current.id} onClick={() => choose(g.id)}>
            {g.name}
          </Chip>
        ))}
      </div>
      <AttendanceMonthReport key={current.id} groupId={current.id} groupName={current.name} month={month} />
    </div>
  );
}

/** T-300: "Davomat" bo'limi: oy bo'yicha umumiy, guruhlar bo'yicha va tanlangan guruhning oylik jadvali */
export function AttendanceStats({ s, month }: { s: MonthStats; month: string }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        <StatCard
          value={percent(s.attendance.rate)}
          label="Davomat"
          hint={`${s.attendance.absent} marta kelmagan`}
        />
      </div>
      <Attendance a={s.attendance} />
      <GroupReport month={month} />
    </>
  );
}
