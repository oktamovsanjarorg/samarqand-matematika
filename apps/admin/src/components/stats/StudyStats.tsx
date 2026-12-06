import type { MonthStats } from "@samarqand/shared";
import { StudentLink } from "../BackNav";
import { StatCard } from "./StatCard";
import { WeeksChart } from "./WeeksChart";

export const percent = (v: number | null) => (v === null ? "–" : `${v}%`);

function Top({ top }: { top: MonthStats["top"] }) {
  return (
    <section className="card space-y-2" aria-label="Eng yaxshilar">
      <h2 className="font-bold">Eng yaxshilar</h2>
      {top.length === 0 ? (
        <p className="text-sm text-hint">Mavzu testlarida kamida 20 ta javob bergan oʻquvchi yoʻq</p>
      ) : (
        <ol className="space-y-1 text-sm">
          {top.map((t, i) => (
            <li key={t.userId} className="flex items-center justify-between gap-2">
              <StudentLink id={t.userId} className="min-w-0 truncate font-semibold text-link">
                {i + 1}. {t.name}
              </StudentLink>
              <span className="shrink-0 tabular-nums text-hint">
                {t.answers} ta javob · <b className="text-text">{t.percent}%</b>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** T-300: "O'quv natijalari" bo'limi: o'quvchilar, testlar, 8 haftalik faollik va eng yaxshilar */
export function StudyStats({ s }: { s: MonthStats }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        <StatCard
          value={s.students.total}
          label="Oʻquvchilar"
          hint={`+${s.students.newThisMonth} shu oyda qabul qilingan`}
        />
        <StatCard value={s.students.active} label="Shu oyda test topshirgan" />
        <StatCard
          value={percent(s.topicTests.correctPercent)}
          label="Mavzu testlarida toʻgʻri"
          hint={`${s.topicTests.attempts} ta test topshirilgan`}
        />
        <StatCard
          value={percent(s.weekly.avgPercent)}
          label="Haftalik testlarda oʻrtacha"
          hint={`${s.weekly.tests} ta test, ${s.weekly.submitted} ta topshirish`}
        />
      </div>
      <WeeksChart weeks={s.weeks} />
      <Top top={s.top} />
    </>
  );
}
