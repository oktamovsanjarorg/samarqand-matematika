import type { MonthStats } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { useSearchParams } from "react-router-dom";
import { activeGroups, useGroups } from "../../lib/groups";
import { AttendanceMonthReport } from "../groups/AttendanceMonth";
import { GroupRail } from "../groups/GroupRail";
import { Meter } from "./Meter";
import { percent } from "./StudyStats";

function Attendance({ a }: { a: MonthStats["attendance"] }) {
  return (
    <Block title="Davomat guruhlar boʻyicha">
      <p className="mb-1 text-sub text-hint">
        Oy boʻyicha {percent(a.rate)}, {a.absent} marta kelmagan
      </p>
      {a.byGroup.length === 0 ? (
        <p className="text-sub text-hint">Bu oyda davomat olinmagan</p>
      ) : (
        <ul aria-label="Davomat guruhlar boʻyicha">
          {a.byGroup.map((g) => (
            <Meter
              key={g.groupId}
              name={g.name}
              value={percent(g.rate)}
              percent={g.rate ?? 0}
              to={`/groups/${g.groupId}`}
              linkLabel={`${g.name}: ${percent(g.rate)}, ${g.days} kun, ${g.absent} marta kelmagan`}
            />
          ))}
        </ul>
      )}
    </Block>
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
    <GroupRail
      label="Guruh"
      items={groups.map((g) => ({ id: g.id, name: g.name, count: g.studentCount }))}
      value={current.id}
      onChange={choose}
    >
      <AttendanceMonthReport key={current.id} groupId={current.id} groupName={current.name} month={month} />
    </GroupRail>
  );
}

/** T-300: "Davomat" bo'limi: oy bo'yicha umumiy, guruhlar bo'yicha va tanlangan guruhning oylik jadvali */
export function AttendanceStats({ s, month }: { s: MonthStats; month: string }) {
  return (
    <>
      <Attendance a={s.attendance} />
      <div className="px-4 md:px-0">
        <GroupReport month={month} />
      </div>
    </>
  );
}
