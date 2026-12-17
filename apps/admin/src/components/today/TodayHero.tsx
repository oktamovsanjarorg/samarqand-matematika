import type { TodayLesson } from "@samarqand/shared";
import { Hero } from "@samarqand/ui";
import { Link } from "react-router-dom";
import { pickHero, tashkentMinutes } from "./lesson-now";

export const attendanceLink = (groupId: string) => `/attendance?group=${groupId}`;

/**
 * R-06: sahifadagi bitta to'q ko'k blok: hozirgi (yoki keyingi) dars va bitta bosishda davomat.
 * Davomat huquqi bo'lmasa tugma yo'q
 */
export function TodayHero({ lessons, canMark }: { lessons: TodayLesson[]; canMark: boolean }) {
  const pick = pickHero(lessons, tashkentMinutes());
  if (!pick) return null;
  if (pick.kind === "done")
    return (
      <Hero
        testId="today-hero"
        label={`Bugungi ${pick.count} darsda davomat olindi`}
        value="Hammasi belgilandi"
      >
        <p className="mt-1 text-sub text-white/85">{pick.students} oʻquvchi</p>
      </Hero>
    );
  const { lesson } = pick;
  const when = [lesson.time, `${lesson.members} oʻquvchi`].filter(Boolean).join(", ");
  return (
    <Hero testId="today-hero" label={pick.kind === "now" ? "Hozir dars" : "Keyingi dars"} value={lesson.name}>
      <p className="mt-1">{when}</p>
      {canMark && (
        <Link
          to={attendanceLink(lesson.groupId)}
          className="tap mt-3.5 flex min-h-btn w-full items-center justify-center rounded-ctl bg-section font-semibold text-brand md:w-fit md:px-6"
        >
          Davomat olish
        </Link>
      )}
    </Hero>
  );
}
