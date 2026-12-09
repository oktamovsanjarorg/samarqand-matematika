import {
  ATTENDANCE_LABELS,
  CHILD_RESULT_KINDS,
  type AttendanceStatus,
  type ChildDayMark,
  type ChildPeriod,
  type ChildProgress,
  type ChildResultRow,
  type HomeworkStatus,
} from "@samarqand/shared";
import { Check, Clock, X } from "lucide-react";
import { useState } from "react";
import { dayMonth, monthCells, todayKey, weekDates, WEEKDAYS, type GrowthUnit } from "./growth";

const SHOWN = 5;
const STATUS = {
  PRESENT: { Icon: Check, tone: "text-success", cell: "bg-success/10" },
  LATE: { Icon: Clock, tone: "text-accent", cell: "bg-accent/10" },
  ABSENT: { Icon: X, tone: "text-danger", cell: "bg-danger/10" },
} as const satisfies Record<AttendanceStatus, object>;
const HOMEWORK: Record<HomeworkStatus, { text: string; tone: string }> = {
  DONE: { text: "Vazifa bajarilgan", tone: "text-hint" },
  PARTIAL: { text: "Vazifa chala", tone: "text-accent" },
  NOT_DONE: { text: "Vazifa bajarilmagan", tone: "text-danger" },
};

const num = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const scoreOf = (r: ChildResultRow) => {
  if (r.missed) return "Topshirmagan";
  return r.max ? `${num(r.score)}/${num(r.max)}` : "Tekshirilmoqda";
};

function Result({ r, day }: { r: ChildResultRow; day?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <p className="min-w-0 break-words">
        <span className="font-semibold">{r.title}</span>
        <span className="block text-xs text-hint">
          {CHILD_RESULT_KINDS[r.kind]}
          {day && `, ${dayMonth(r.date)}`}
        </span>
      </p>
      <p className={`shrink-0 text-right font-bold tabular-nums ${r.missed ? "text-danger" : ""}`}>
        {r.percent === null ? scoreOf(r) : `${r.percent}%`}
        {r.percent !== null && <span className="block text-xs font-normal text-hint">{scoreOf(r)}</span>}
      </p>
    </div>
  );
}

function Mark({ m }: { m: ChildDayMark }) {
  const s = STATUS[m.status];
  return (
    <div className="text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <span className={`flex items-center gap-1.5 font-bold ${s.tone}`}>
          <s.Icon size={16} strokeWidth={2.5} aria-hidden /> {ATTENDANCE_LABELS[m.status]}
        </span>
        {m.homework && <span className={HOMEWORK[m.homework].tone}>{HOMEWORK[m.homework].text}</span>}
      </div>
      {m.note && <p className="text-hint">Ustoz izohi: {m.note}</p>}
    </div>
  );
}

type Records = Pick<ChildProgress, "days" | "results">;

/** Kundalikning hafta varag'i: har kun o'z qatorida. Yakshanba faqat yozuvi bo'lsa */
function WeekPage({ start, days, results }: Records & { start: string }) {
  const today = todayKey();
  return (
    <ol data-testid="diary-week">
      {weekDates(start).map(({ name, date }, i) => {
        const marks = days.filter((d) => d.date === date);
        const rows = results.filter((r) => r.date === date);
        const empty = !marks.length && !rows.length;
        if (empty && i === 6) return null;
        const isToday = date === today;
        return (
          <li key={date} className="flex border-t border-hint/15" data-testid="diary-day">
            <p
              className={`w-14 shrink-0 border-r border-brand/30 py-2.5 text-sm leading-tight ${isToday ? "text-brand" : date > today ? "text-hint" : ""}`}
            >
              <span className="block font-bold">{name}</span>
              <span className="block text-xs tabular-nums">{dayMonth(date)}</span>
            </p>
            <div className="min-w-0 flex-1 space-y-2 py-2.5 pl-3">
              {marks.map((m, k) => (
                <Mark key={k} m={m} />
              ))}
              {rows.map((r) => (
                <Result key={r.key} r={r} />
              ))}
              {empty && (
                <p className={isToday ? "text-sm text-hint" : "sr-only"}>
                  {isToday ? "Bugun hali yozuv yoʻq" : "Yozuv yoʻq"}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Oy taqvimi: dars kunlari holat belgisi bilan (rang yagona belgi emas: ikonka ham bor) */
function Calendar({ start, days }: { start: string; days: ChildDayMark[] }) {
  const today = todayKey();
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 pb-1 text-center text-xs text-hint" aria-hidden>
        {WEEKDAYS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-1" data-testid="diary-month">
        {monthCells(start).map((date, i) => {
          if (!date) return <li key={`bosh-${i}`} aria-hidden />;
          const m = days.find((d) => d.date === date);
          const s = m && STATUS[m.status];
          return (
            <li
              key={date}
              className={`flex h-11 flex-col items-center justify-center rounded-lg text-xs tabular-nums ${s ? `${s.cell} font-bold` : "text-hint"} ${date === today ? "ring-1 ring-brand" : ""}`}
            >
              {Number(date.slice(8))}
              {s && <s.Icon size={14} strokeWidth={2.5} className={s.tone} aria-hidden />}
              {m && <span className="sr-only">{ATTENDANCE_LABELS[m.status]}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function MonthFacts({ p }: { p: ChildPeriod }) {
  const { came, late, absent } = p.attendance;
  const { done, partial, notDone } = p.homework;
  const homework = done + partial + notDone;
  const rows = [
    ["Keldi", `${came - late} marta`],
    ["Kechikdi", `${late} marta`],
    ["Kelmadi", `${absent} marta`],
    ["Uy vazifasi bajarildi", homework ? `${homework} tadan ${done} ta` : "Belgilanmagan"],
    ["Topshirgan testlari", `${p.tests} ta`],
  ];
  return (
    <dl className="divide-y divide-hint/10 text-sm" data-testid="growth-facts">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-3 py-2">
          <dt className="text-hint">{label}</dt>
          <dd className="font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function MonthResults({ rows }: { rows: ChildResultRow[] }) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <div>
      <h4 className="pb-1 text-sm font-bold">Shu oydagi natijalar</h4>
      <ul className="divide-y divide-hint/10" data-testid="growth-results">
        {(all ? rows : rows.slice(0, SHOWN)).map((r) => (
          <li key={r.key} className="py-2">
            <Result r={r} day />
          </li>
        ))}
      </ul>
      {!all && rows.length > SHOWN && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="tap min-h-11 text-sm font-semibold text-link"
        >
          Yana {rows.length - SHOWN} ta
        </button>
      )}
    </div>
  );
}

/** Farzand kundaligi (T-350): hafta kunma-kun, oy esa davomat taqvimi va natijalar bilan */
export function ChildDiary(p: { unit: GrowthUnit; periods: ChildPeriod[]; index: number; d: ChildProgress }) {
  const period = p.periods[p.index];
  if (!period) return null;
  const next = p.periods[p.index + 1];
  const inside = (x: { date: string }) => x.date >= period.start && (!next || x.date < next.start);
  const days = p.d.days.filter(inside);
  const results = p.d.results.filter(inside);
  if (p.unit === "week") return <WeekPage start={period.start} days={days} results={results} />;
  return (
    <div className="space-y-4">
      <Calendar start={period.start} days={days} />
      <MonthFacts p={period} />
      <MonthResults key={period.start} rows={results} />
    </div>
  );
}
