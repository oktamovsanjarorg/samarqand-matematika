import type { AttendanceStatus, ChildDayMark } from "@samarqand/shared";
import { useState } from "react";
import { useChildProgress } from "../../lib/parent";
import { ErrorState } from "../states";
import { DayMark } from "./DayMark";
import { dayMonth, todayKey, WEEKDAYS } from "./growth";
import { homeworkText, LESSON_FILTERS, recentLessons, type LessonFilter } from "./lessons";

const weekday = (date: string) => WEEKDAYS[(new Date(date).getUTCDay() + 6) % 7];

/** Faqat kuni bor filtrlar chiqadi; hammasi joyida bo'lsa tanlov kerak emas */
function Filters(p: { days: ChildDayMark[]; value: LessonFilter; onChange: (f: LessonFilter) => void }) {
  const shown = LESSON_FILTERS.map((f) => ({ ...f, count: p.days.filter(f.match).length })).filter(
    (f) => f.count,
  );
  if (shown.length < 2) return null;
  return (
    <div className="flex flex-wrap gap-2 pb-2" role="group" aria-label="Qaysi kunlar">
      {shown.map((f) => (
        <button
          key={f.id}
          type="button"
          aria-pressed={p.value === f.id}
          onClick={() => p.onChange(f.id)}
          className={`tap min-h-11 rounded-xl border px-3 text-sm font-bold ${
            p.value === f.id ? "border-brand bg-brand-soft text-brand" : "border-hint/25 text-hint"
          }`}
        >
          {f.label} <span className="tabular-nums">{f.count}</span>
        </button>
      ))}
    </div>
  );
}

function Lessons({ days }: { days: ChildDayMark[] }) {
  const [filter, setFilter] = useState<LessonFilter>("all");
  const n = (st: AttendanceStatus) => days.filter((d) => d.status === st).length;
  // Yangilangan ma'lumotda tanlangan turdagi kun qolmasa, hammasi ko'rinadi
  const match = LESSON_FILTERS.find((f) => f.id === filter && days.some(f.match))?.match ?? (() => true);
  return (
    <>
      <h3 className="font-bold">
        Oxirgi 30 kun: keldi {n("PRESENT")}, kechikdi {n("LATE")}, kelmadi {n("ABSENT")}
      </h3>
      <p className="pb-3 text-sm text-hint">{homeworkText(days)}</p>
      <Filters days={days} value={filter} onChange={setFilter} />
      <ul className="divide-y divide-hint/10">
        {days.filter(match).map((d, i) => (
          <li key={`${d.date}-${i}`} className="flex gap-3 py-2.5">
            <p className="w-12 shrink-0 text-sm leading-tight">
              <span className="block font-bold">{weekday(d.date)}</span>
              <span className="block text-xs tabular-nums text-hint">{dayMonth(d.date)}</span>
            </p>
            <div className="min-w-0 flex-1">
              <DayMark m={d} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/** T-303, T-352: oxirgi 30 kun darslari: qaysi kuni kelgan, uy vazifasini qilgan yoki qilmagan */
export function ChildAttendance({ studentId }: { studentId: string }) {
  const q = useChildProgress(studentId);
  if (q.isPending) return <div className="skeleton h-64" aria-busy="true" />;
  if (q.isError && !q.data) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />;
  const days = recentLessons(q.data.days, todayKey());
  return (
    <section className="card py-3" data-testid="child-attendance">
      {days.length ? (
        <Lessons days={days} />
      ) : (
        <p className="text-sm text-hint">Oxirgi 30 kunda davomat belgilanmagan</p>
      )}
    </section>
  );
}
