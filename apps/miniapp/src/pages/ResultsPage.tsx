import { MistakesCard } from "../components/home/MistakesCard";
import { Recommendations } from "../components/home/Recommendations";
import { HISTORY_LINKS, LinkList } from "../components/profile/HistoryLinks";
import { ResultList } from "../components/results/ResultList";
import {
  byNewest,
  mockResults,
  offlineResults,
  quickResults,
  topicResults,
  weeklyResults,
} from "../components/results/results";
import { Tile, Topics } from "../components/results/StatsParts";
import { EmptyState } from "../components/states";
import { useOfflineResults, useStats } from "../lib/me";
import { useMockList } from "../lib/mock";
import { useQuickList } from "../lib/quick";
import { useWeeklyList } from "../lib/weekly";

/** Hamma testlar natijasi, yangisi tepada */
function useAllResults() {
  const quick = useQuickList().data ?? [];
  const weekly = useWeeklyList().data ?? [];
  const mock = useMockList().data ?? [];
  const topic = useStats().data?.recent ?? [];
  const offline = useOfflineResults().data ?? [];
  return [
    ...quickResults(quick),
    ...weeklyResults(weekly),
    ...mockResults(mock),
    ...topicResults(topic),
    ...offlineResults(offline),
  ].sort(byNewest);
}

/**
 * Natijalar (T-345): o'quvchi o'z natijasini bitta joyda ko'radi: umumiy ko'rsatkich,
 * hamma testlar natijasi, nimani takrorlash kerak va mavzular bo'yicha.
 */
export function ResultsPage() {
  const stats = useStats().data;
  const items = useAllResults();
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-extrabold">Natijalar</h1>
      {stats && (
        <div className="flex gap-3" data-testid="tiles">
          <Tile label="Topshirilgan test" value={String(stats.tests)} />
          <Tile
            label="Oʻrtacha natija"
            value={stats.averagePercent === null ? "—" : `${stats.averagePercent}%`}
          />
        </div>
      )}
      <MistakesCard />
      {items.length > 0 ? (
        <ResultList items={items} />
      ) : (
        <EmptyState title="Hali natija yoʻq" hint="Test ishlang: natijangiz shu yerda chiqadi." />
      )}
      <Recommendations />
      {stats && stats.topics.length > 0 && <Topics topics={stats.topics} />}
      <LinkList links={HISTORY_LINKS} label="Natijalar tarixi" />
    </div>
  );
}
