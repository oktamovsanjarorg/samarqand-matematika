import type { ChildSummary, NextLesson } from "@samarqand/shared";
import { Hero } from "@samarqand/ui";
import { uzDate } from "../../lib/time";
import { todayKey } from "./growth";
import { lessonSentence } from "./lessons";
import { Truss } from "./Truss";

const when = (n: NextLesson, today: string) =>
  [n.date === today ? "bugun" : uzDate(n.date), n.time].filter(Boolean).join(", ");

/** Sahifadagi birinchi javob: bugungi (yoki oxirgi) dars bitta gapda, ustoz izohi va keyingi dars */
export function LessonHero({ s }: { s: ChildSummary }) {
  const today = todayKey();
  const { lastLesson: last, nextLesson: next } = s;
  if (!last && !next) return null;
  const label = !last
    ? "Keyingi dars"
    : last.date === today
      ? "Bugungi dars"
      : `Oxirgi dars, ${uzDate(last.date)}`;
  const value = last ? lessonSentence(last) : next && when(next, today);
  return (
    <Hero label={label} value={value} testId="child-lesson">
      <Truss width={170} className="pointer-events-none absolute -bottom-6 -right-3 opacity-15" />
      {last?.note && <p className="relative mt-1">Ustoz: {last.note}</p>}
      {last && next && (
        <p className="relative mt-1 text-sub text-white/85">Keyingi dars: {when(next, today)}</p>
      )}
    </Hero>
  );
}
