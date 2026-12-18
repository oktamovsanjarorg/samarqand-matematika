import type { MyProfile, MySchool } from "@samarqand/shared";
import { Block, List, Row, Skeleton } from "@samarqand/ui";
import { BookOpen, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useProfile, useSchool, useStats } from "../../lib/me";
import { useMockList } from "../../lib/mock";
import { useQuickList } from "../../lib/quick";
import { useWeeklyList } from "../../lib/weekly";
import { useAuth } from "../../store/auth";
import { AccessSteps } from "./AccessSteps";
import { AskAi } from "./AskAi";
import { LessonHero, LessonRow, TestHero } from "./Heroes";
import { LastLesson } from "./LastLesson";
import { NewResult } from "./NewResult";
import { TodayHead } from "./TodayHead";
import { useOpenTest } from "./useOpenTest";

/** Hali test topshirmagan o'quvchiga birinchi qadam (mashq bor bo'lsa) */
function FirstStep() {
  return (
    <Block flush testId="first-step">
      <Link to="/practice" className="tap block">
        <List>
          <Row
            icon={<BookOpen size={22} aria-hidden />}
            title="Birinchi mavzu testini ishlang"
            sub="Mashq boʻlimida mavzuni tanlang"
            value={<ChevronRight size={18} className="text-hint" aria-hidden />}
          />
        </List>
      </Link>
    </Block>
  );
}

/**
 * Tepada bitta to'q ko'k blok: ochiq test, bo'lmasa to'liq kirishga keyingi qadam, bo'lmasa keyingi dars.
 * Qolganlari oddiy blok bo'lib pastda turadi.
 */
function Top({ profile, school }: { profile?: MyProfile; school?: MySchool }) {
  const test = useOpenTest();
  const access = profile && !profile.access.full ? profile.access : null;
  const stepsHero = !test && !!access && access.mode !== "CLOSED";
  return (
    <>
      {test && <TestHero test={test} />}
      {access && <AccessSteps access={access} hero={!test} />}
      {school && (test || stepsHero ? <LessonRow school={school} /> : <LessonHero school={school} />)}
    </>
  );
}

/** Test ro'yxatlari kelguncha tepadagi blok "sakramasin" */
function useLoading(hasPractice: boolean) {
  const school = useSchool().isLoading;
  const lists = [useQuickList(), useWeeklyList(), useMockList()].some((q) => q.isLoading);
  return school || (hasPractice && lists);
}

/** Salomdagi ism: profildagi birinchi so'z, bo'lmasa Telegram ismi */
function useFirstName() {
  const user = useAuth((s) => s.user);
  return useProfile().data?.fullName?.split(" ")[0] ?? user?.firstName;
}

/** "Bugun" (R-03, docs/redesign/mockups/ilova-02-bugun.html) */
export function Today() {
  const name = useFirstName();
  const profile = useProfile().data;
  const school = useSchool().data;
  const stats = useStats().data;
  const loading = useLoading(!!profile?.hasPractice);
  const last = school?.attendance[0];
  return (
    <div className="-mx-4 -mt-4 flex flex-col gap-2.5 md:mx-auto md:max-w-xl">
      <TodayHead name={name} />
      {loading ? <Skeleton className="mx-4 h-40" /> : <Top profile={profile} school={school} />}
      {profile?.hasPractice && stats?.tests === 0 && !stats.open && <FirstStep />}
      {last && <LastLesson row={last} />}
      <NewResult />
      <AskAi />
    </div>
  );
}
