import type { MonthStats } from "@samarqand/shared";
import { Avatar, Block, List, Row } from "@samarqand/ui";
import { useBackState } from "../BackNav";
import { LinkRow } from "../today/LinkRow";
import { WeeksChart } from "./WeeksChart";

export const percent = (v: number | null) => (v === null ? "–" : `${v}%`);

function Top({ top }: { top: MonthStats["top"] }) {
  const back = useBackState();
  return (
    <Block title="Eng yaxshilar" flush>
      {top.length === 0 ? (
        <p className="px-4 pb-3.5 text-sub text-hint">
          Mavzu testlarida kamida 20 ta javob bergan oʻquvchi yoʻq
        </p>
      ) : (
        <List label="Eng yaxshilar">
          {top.map((t) => (
            <LinkRow
              key={t.userId}
              to={`/students/${t.userId}`}
              state={back}
              icon={<Avatar id={t.userId} name={t.name} />}
              title={t.name}
              sub={`${t.answers} ta javob`}
              value={<b className="tabular-nums">{t.percent}%</b>}
            />
          ))}
        </List>
      )}
    </Block>
  );
}

/** T-300: "O'qish" bo'limi: o'quvchilar, testlar, 8 haftalik faollik va eng yaxshilar */
export function StudyStats({ s }: { s: MonthStats }) {
  return (
    <>
      <Block title="Shu oyda" flush>
        <List>
          <Row
            title="Oʻquvchilar"
            sub={`+${s.students.newThisMonth} shu oyda qabul qilingan`}
            value={s.students.total}
          />
          <Row title="Test topshirgan" value={s.students.active} />
          <Row
            title="Mavzu testlarida toʻgʻri"
            sub={`${s.topicTests.attempts} ta test topshirilgan`}
            value={percent(s.topicTests.correctPercent)}
          />
          <Row
            title="Haftalik testlarda oʻrtacha"
            sub={`${s.weekly.tests} ta test, ${s.weekly.submitted} ta topshirish`}
            value={percent(s.weekly.avgPercent)}
          />
        </List>
      </Block>
      <WeeksChart weeks={s.weeks} />
      <Top top={s.top} />
    </>
  );
}
