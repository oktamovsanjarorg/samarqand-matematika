import { Block } from "@samarqand/ui";
import { ChevronRight, FileCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useOfflineResults, useStats } from "../../lib/me";
import { useMockList } from "../../lib/mock";
import { useQuickList } from "../../lib/quick";
import { isRecent, uzDay } from "../../lib/today";
import { useWeeklyList } from "../../lib/weekly";
import {
  byNewest,
  mockResults,
  offlineResults,
  quickResults,
  topicResults,
  weeklyResults,
} from "../results/results";
import { SECTION_LINK } from "./LastLesson";

/** Shundan eski natija "yangi" emas: u faqat Natijalarda */
const FRESH_DAYS = 30;

const tashkentDay = (at: string) =>
  at.length === 10 ? at : new Date(new Date(at).getTime() + 5 * 3600_000).toISOString().slice(0, 10);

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
  if (!item || !isRecent(item.at, new Date(), FRESH_DAYS)) return null;
  const place = offline.find((r) => `o-${r.id}` === item.key)?.place;
  return { ...item, place };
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
      <Link to={r.to} className="tap flex min-h-row items-center gap-3 px-4 py-2.5">
        <FileCheck size={22} className="shrink-0 text-brand" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block break-words font-[550]">{r.title}</span>
          <span className="block text-sub text-hint">
            {r.kind}, {uzDay(tashkentDay(r.at))}
          </span>
        </span>
        <span className="shrink-0 text-right font-[650]">
          {r.score}
          {r.place && <span className="block text-cap font-normal text-hint">{r.place}-oʻrin</span>}
        </span>
        <ChevronRight size={18} className="shrink-0 text-hint" />
      </Link>
    </Block>
  );
}
