import { Segment } from "@samarqand/ui";
import { useSearchParams } from "react-router-dom";
import { LessonList } from "../components/lesson/LessonList";
import { TestsTab } from "../components/practice/TestsTab";
import { Screen, ScreenHead } from "../components/Screen";

type Tab = "tests" | "topics";
const TABS: { value: Tab; label: string }[] = [
  { value: "tests", label: "Testlar" },
  { value: "topics", label: "Mavzular" },
];

/** "Mashq" (R-09, ilova-03): testlar va mavzular. Pastki tab faqat nashr qilingan narsa bo'lsa chiqadi */
export function PracticePage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "topics" ? "topics" : "tests";
  return (
    <Screen>
      <ScreenHead title="Mashq" />
      <div className="px-4 md:px-0">
        <Segment
          label="Mashq boʻlimi"
          options={TABS}
          value={tab}
          onChange={(v) => setParams(v === "topics" ? { tab: v } : {}, { replace: true })}
        />
      </div>
      {tab === "tests" ? <TestsTab /> : <LessonList />}
    </Screen>
  );
}
