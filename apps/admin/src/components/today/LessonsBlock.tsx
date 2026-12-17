import type { TodayLesson } from "@samarqand/shared";
import { Block, List, Tag } from "@samarqand/ui";
import { Link } from "react-router-dom";
import { lessonState, tashkentMinutes, type LessonState } from "./lesson-now";
import { attendanceLink } from "./TodayHero";

function Status({ l, state, canMark }: { l: TodayLesson; state: LessonState; canMark: boolean }) {
  if (state === "done") return <Tag tone="ok">Davomat olindi</Tag>;
  if (state === "later") return <Tag>{l.time} da</Tag>;
  if (!canMark) return <Tag tone="warn">{`davomat ${l.marked}/${l.members}`}</Tag>;
  return (
    <Link
      to={attendanceLink(l.groupId)}
      aria-label={`${l.name}: davomat`}
      className="tap inline-flex min-h-10 shrink-0 items-center rounded-ctl bg-brand px-3.5 text-sm font-semibold text-white"
    >
      Davomat
    </Link>
  );
}

function LessonRow(p: { l: TodayLesson; state: LessonState; canMark: boolean }) {
  const { l } = p;
  return (
    <li
      data-testid="lesson-today"
      className="relative flex min-h-row items-center gap-3 px-4 py-2.5 before:absolute before:left-4 before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden"
    >
      <b className="w-12 shrink-0 text-[17px] font-bold tabular-nums text-brand">{l.time ?? "—"}</b>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-[550]">{l.name}</span>
        <span className="block text-sub text-hint">{l.members} oʻquvchi</span>
      </span>
      <Status l={l} state={p.state} canMark={p.canMark} />
    </li>
  );
}

/**
 * T-270, R-06: bugun jadval bo'yicha darsi bor guruhlar: vaqt, nom, a'zolar va davomat holati.
 * Jadvali yozilmagan yoki tushunilmagan guruh bu yerda chiqmaydi
 */
export function LessonsBlock({ lessons, canMark }: { lessons: TodayLesson[]; canMark: boolean }) {
  if (!lessons.length && !canMark) return null;
  const now = tashkentMinutes();
  // T-217: jadvali yozilmagan guruh ham shu yerdan: Davomat sahifasi belgilanmagan guruhdan ochiladi
  const all = canMark && (
    <Link to="/attendance" className="text-sub font-semibold text-link">
      Hamma guruhlar
    </Link>
  );
  return (
    <Block title="Bugungi darslar" action={all} flush testId="lessons-today">
      {!lessons.length && <p className="px-4 pb-3.5 text-sub text-hint">Jadval boʻyicha bugun dars yoʻq</p>}
      {lessons.length > 0 && (
        <List label="Bugungi darslar">
          {lessons.map((l) => (
            <LessonRow key={l.groupId} l={l} state={lessonState(l, now)} canMark={canMark} />
          ))}
        </List>
      )}
    </Block>
  );
}
