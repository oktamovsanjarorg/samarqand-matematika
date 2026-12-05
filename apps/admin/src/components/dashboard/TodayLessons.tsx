import type { TodayLesson } from "@samarqand/shared";
import { CalendarClock, Check, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

function Row({ l, canMark }: { l: TodayLesson; canMark: boolean }) {
  const done = l.members > 0 && l.marked >= l.members;
  const body = (
    <>
      <span className="w-12 shrink-0 font-bold tabular-nums text-brand">{l.time ?? "—"}</span>
      <span className="min-w-0 flex-1 truncate font-semibold">{l.name}</span>
      {done ? (
        <span className="flex items-center gap-1 text-sm font-semibold text-success">
          <Check size={16} /> olindi
        </span>
      ) : (
        <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-xs font-bold text-accent">
          davomat {l.marked}/{l.members}
        </span>
      )}
      {canMark && <ChevronRight size={18} className="shrink-0 text-hint" />}
    </>
  );
  return (
    <li data-testid="lesson-today">
      {canMark ? (
        <Link to={`/attendance?group=${l.groupId}`} className="tap flex items-center gap-3 py-2.5">
          {body}
        </Link>
      ) : (
        <div className="flex items-center gap-3 py-2.5">{body}</div>
      )}
    </li>
  );
}

/**
 * T-270: bugun jadval bo'yicha darsi bor guruhlar va davomat holati; bosilsa shu guruh davomati ochiladi.
 * Jadvali yozilmagan yoki tushunilmagan guruh bu yerda chiqmaydi
 */
export function TodayLessons({ lessons, canMark }: { lessons: TodayLesson[]; canMark: boolean }) {
  if (!lessons.length) return null;
  const left = lessons.filter((l) => l.marked < l.members).length;
  return (
    <section className="space-y-2" aria-label="Bugungi darslar">
      <h2 className="flex items-center gap-2 font-bold">
        <CalendarClock size={18} className="text-brand" /> Bugungi darslar
        {left > 0 && <span className="text-sm font-semibold text-accent">davomat kutmoqda: {left}</span>}
      </h2>
      <ul className="card divide-y divide-hint/10 py-1">
        {lessons.map((l) => (
          <Row key={l.groupId} l={l} canMark={canMark} />
        ))}
      </ul>
    </section>
  );
}
