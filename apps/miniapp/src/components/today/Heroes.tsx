import type { MySchool } from "@samarqand/shared";
import { Block, Hero, List, Panjara, Row, type PanjaraCell } from "@samarqand/ui";
import { CalendarDays } from "lucide-react";
import { Link } from "react-router-dom";
import { dayLabel, thisMonth } from "../../lib/today";
import { HERO_ACTION, HeroMark } from "./AccessSteps";
import type { OpenTest } from "./useOpenTest";

export function TestHero({ test }: { test: OpenTest }) {
  return (
    <Hero label={test.label} value={test.title} testId={test.testId}>
      <HeroMark />
      <p className="mt-1">{test.meta}</p>
      <Link to={test.to} className={HERO_ACTION}>
        {test.cta}
      </Link>
    </Hero>
  );
}

const CELL = { PRESENT: "full", LATE: "half", ABSENT: "miss" } as const satisfies Record<string, PanjaraCell>;

const when = (next: NonNullable<MySchool["nextLesson"]>) =>
  [dayLabel(next.date, new Date()), next.time].filter(Boolean).join(" ");

/** Keyingi dars va shu oyning davomati */
export function LessonHero({ school }: { school: MySchool }) {
  const next = school.nextLesson;
  if (!next) return null;
  const month = thisMonth(school.attendance, new Date());
  const came = month.filter((r) => r.status !== "ABSENT").length;
  const summary = `Shu oy ${month.length} darsdan ${came} tasiga keldingiz`;
  return (
    <Hero label="Keyingi dars" value={when(next)} testId="next-lesson">
      <HeroMark />
      <p className="mt-1">{school.group?.name}</p>
      {month.length > 0 && (
        <>
          <div className="mt-3.5">
            <Panjara cells={month.map((r) => CELL[r.status])} label={summary} onBrand />
          </div>
          <p className="mt-1.5 text-sub text-white/85">{summary}</p>
        </>
      )}
    </Hero>
  );
}

/** Tepada test yoki qadam turganda keyingi dars bitta qator bo'lib qoladi */
export function LessonRow({ school }: { school: MySchool }) {
  const next = school.nextLesson;
  if (!next) return null;
  const day = dayLabel(next.date, new Date());
  return (
    <Block flush testId="next-lesson">
      <List>
        <Row
          icon={<CalendarDays size={22} aria-hidden />}
          title={next.time ? `${day} ${next.time} da dars` : `${day} dars`}
          sub={school.group?.name}
        />
      </List>
    </Block>
  );
}
