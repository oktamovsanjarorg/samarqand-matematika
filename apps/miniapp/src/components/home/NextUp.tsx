import type { MyStats, StudentQuickRow } from "@samarqand/shared";
import { CalendarCheck, ClipboardList, PlayCircle } from "lucide-react";
import { useMockList } from "../../lib/mock";
import { useQuickList } from "../../lib/quick";
import { timeLeft } from "../../lib/time";
import { useWeeklyList } from "../../lib/weekly";
import { ActionCard } from "./ActionCard";

/** Boshlangan mavzu testi: davom ettirish (T-024) */
export function ContinueCard({ open }: { open: NonNullable<MyStats["open"]> }) {
  return (
    <ActionCard
      to={`/topics/${open.topicId}/test${open.mistakes ? "?mistakes=1" : ""}`}
      kicker="Tugallanmagan test"
      title={open.mistakes ? "Xatolar ustida ishlashni davom ettiring" : "Testni davom ettiring"}
      meta={`${open.topicTitle} · ${open.answered}/${open.total} javob`}
      cta="Davom ettirish"
      Icon={PlayCircle}
      testId="continue"
    />
  );
}

function QuickCard({ t }: { t: StudentQuickRow }) {
  const minutes = t.durationMin ? ` · ${t.durationMin} daqiqa` : "";
  return (
    <ActionCard
      to={`/quick/${t.id}`}
      kicker={t.attempt ? "Test davom etmoqda" : "Yangi test"}
      title={t.title}
      meta={`${t.questionCount} ta savol${minutes}`}
      cta={t.attempt ? "Davom ettirish" : "Boshlash"}
      Icon={ClipboardList}
      testId="next-test"
    />
  );
}

/** Ochiq va hali topshirilmagan eng muhim test: tez test, haftalik yoki mock */
export function NextTest() {
  const quick = useQuickList().data?.find((t) => t.window === "open" && !t.attempt?.submitted);
  const weekly = useWeeklyList().data?.find((t) => t.status === "OPEN" && !t.my.submitted);
  const mock = useMockList().data?.find((t) => t.status === "OPEN" && !t.my.submitted);
  if (quick) return <QuickCard t={quick} />;
  const w = weekly ?? mock;
  if (!w) return null;
  return (
    <ActionCard
      to={weekly ? `/weekly/${w.id}` : `/mocks/${w.id}`}
      kicker={weekly ? "Haftalik test" : "Mock imtihon"}
      title={w.title}
      meta={`${w.questionCount} ta savol · ${timeLeft(w.closesAt, new Date())} qoldi`}
      cta={w.my.started ? "Davom ettirish" : "Boshlash"}
      Icon={CalendarCheck}
      testId="next-test"
    />
  );
}
