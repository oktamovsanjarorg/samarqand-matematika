import { EmptyState, Panjara, Segment, Skeleton } from "@samarqand/ui";
import { useSearchParams } from "react-router-dom";
import { AttendanceTab } from "../components/results/AttendanceTab";
import { Growth } from "../components/results/Growth";
import { ResultList } from "../components/results/ResultList";
import {
  byNewest,
  mockResults,
  offlineResults,
  quickResults,
  topicResults,
  weeklyResults,
} from "../components/results/results";
import { Review } from "../components/results/Review";
import { Topics } from "../components/results/StatsParts";
import { PageScreen } from "../components/PageScreen";
import { useOfflineResults, useStats } from "../lib/me";
import { useMockList } from "../lib/mock";
import { useQuickList } from "../lib/quick";
import { useWeeklyList } from "../lib/weekly";

/** Hamma testlar natijasi, yangisi tepada */
function useAllResults() {
  const quick = useQuickList();
  const weekly = useWeeklyList();
  const mock = useMockList();
  const stats = useStats();
  const offline = useOfflineResults();
  const items = [
    ...quickResults(quick.data ?? []),
    ...weeklyResults(weekly.data ?? []),
    ...mockResults(mock.data ?? []),
    ...topicResults(stats.data?.recent ?? []),
    ...offlineResults(offline.data ?? []),
  ].sort(byNewest);
  const loading = [quick, weekly, mock, stats, offline].some((q) => q.isLoading);
  return { items, loading, topics: stats.data?.topics ?? [] };
}

function Tests() {
  const { items, loading, topics } = useAllResults();
  if (loading) return <Skeleton className="mx-4 h-40" />;
  return (
    <>
      <Growth items={items} />
      {items.length > 0 ? (
        <ResultList items={items} />
      ) : (
        <EmptyState
          title="Hali natija yoʻq"
          hint="Test ishlang: natijangiz shu yerda chiqadi."
          art={<Panjara cells={["none", "none", "none", "none", "none"]} label="Hali natija yoʻq" />}
        />
      )}
      <Review />
      {topics.length > 0 && <Topics topics={topics} />}
    </>
  );
}

const TABS = [
  { value: "testlar", label: "Testlar" },
  { value: "davomat", label: "Davomat" },
] as const;

/** Natijalar (T-345, R-04): testlar va davomat bitta joyda (docs/redesign/mockups/ilova-08-natijalar.html) */
export function ResultsPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "davomat" ? "davomat" : "testlar";
  return (
    <PageScreen title="Natijalar">
      <Segment
        options={[...TABS]}
        value={tab}
        onChange={(v) => setParams(v === "davomat" ? { tab: v } : {}, { replace: true })}
        label="Natijalar boʻlimi"
        className="mx-4 md:mx-0"
      />
      {tab === "davomat" ? <AttendanceTab /> : <Tests />}
    </PageScreen>
  );
}
