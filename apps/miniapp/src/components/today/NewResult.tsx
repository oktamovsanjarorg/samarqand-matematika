import { Block } from "@samarqand/ui";
import { Link } from "react-router-dom";
import { useOfflineResults, useStats } from "../../lib/me";
import { useMockList } from "../../lib/mock";
import { useQuickList } from "../../lib/quick";
import { isRecent } from "../../lib/today";
import { useWeeklyList } from "../../lib/weekly";
import {
  byNewest,
  mockResults,
  offlineResults,
  quickResults,
  topicResults,
  weeklyResults,
} from "../results/results";
import { ResultRow } from "../results/ResultList";
import { SECTION_LINK } from "./LastLesson";

/** Shundan eski natija "yangi" emas: u faqat Natijalarda */
const FRESH_DAYS = 30;

function useNewest() {
  const quick = useQuickList().data ?? [];
  const weekly = useWeeklyList().data ?? [];
  const mock = useMockList().data ?? [];
  const topic = useStats().data?.recent ?? [];
  const offline = useOfflineResults().data ?? [];
  const item = [
    ...quickResults(quick),
    ...weeklyResults(weekly),
    ...mockResults(mock),
    ...topicResults(topic),
    ...offlineResults(offline),
  ].sort(byNewest)[0];
  return item && isRecent(item.at, new Date(), FRESH_DAYS) ? item : null;
}

/** Yangi natija: qog'ozdagi test ham darhol shu yerda (FLOWS.md) */
export function NewResult() {
  const r = useNewest();
  if (!r) return null;
  return (
    <Block
      flush
      title="Yangi natija"
      testId="new-result"
      action={
        <Link to="/results" className={SECTION_LINK}>
          Hammasi
        </Link>
      }
    >
      <ResultRow r={r} />
    </Block>
  );
}
