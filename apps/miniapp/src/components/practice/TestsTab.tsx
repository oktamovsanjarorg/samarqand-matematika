import type { MyStats, StudentMockRow, StudentQuickRow, StudentWeeklyRow } from "@samarqand/shared";
import { Block, EmptyState, List, Row, Skeleton } from "@samarqand/ui";
import { BarChart3, ChevronRight, PencilRuler, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDay, useOfflineResults, useStats } from "../../lib/me";
import { useMockList } from "../../lib/mock";
import { useQuickList } from "../../lib/quick";
import { useWeeklyList } from "../../lib/weekly";
import { MockRow } from "../mock/MockRow";
import { QuickRow } from "../quick/QuickRow";
import {
  byNewest,
  mockResults,
  offlineResults,
  quickResults,
  topicResults,
  weeklyResults,
} from "../results/results";
import { WeeklyRow } from "../weekly/WeeklyRow";
import { TestRow } from "./TestRow";

/** Topshirilganlardan shuncha oxirgisi; qolgani "Natijalar" da */
const DONE_SHOWN = 5;

/** Hali ishlash mumkin yoki ochilishi kutilayotgan testlar */
const stillOpen = <T extends { status: string; my: { submitted: boolean } }>(list: T[]) =>
  list.filter((t) => t.status !== "CLOSED" && !t.my.submitted);

function useDone(
  quick: StudentQuickRow[],
  weekly: StudentWeeklyRow[],
  mock: StudentMockRow[],
  stats?: MyStats,
) {
  const offline = useOfflineResults().data ?? [];
  return [
    ...quickResults(quick),
    ...weeklyResults(weekly),
    ...mockResults(mock),
    ...topicResults(stats?.recent ?? []),
    ...offlineResults(offline),
  ]
    .sort(byNewest)
    .slice(0, DONE_SHOWN);
}

function useLists() {
  const quick = useQuickList();
  const weekly = useWeeklyList();
  const mock = useMockList();
  const stats = useStats().data;
  const [q, w, m] = [quick.data ?? [], weekly.data ?? [], mock.data ?? []];
  const done = useDone(q, w, m, stats);
  return {
    pending: [quick, weekly, mock].some((x) => x.isLoading),
    open: stats?.open ?? null,
    quick: q.filter((t) => t.window !== "closed" && !t.attempt?.submitted),
    weekly: stillOpen(w),
    mocks: stillOpen(m),
    hasWeekly: w.length > 0,
    done,
  };
}

type Lists = ReturnType<typeof useLists>;

/** Hozir ishlash mumkin: tugallanmagan mavzu testi, keyin har turdagi ochiq testlar */
function Available({ l }: { l: Lists }) {
  const now = new Date();
  if (!l.open && !l.quick.length && !l.weekly.length && !l.mocks.length) return null;
  return (
    <Block title="Hozir ishlash mumkin" flush>
      {l.open && (
        <TestRow
          to={`/topics/${l.open.topicId}/test${l.open.mistakes ? "?mistakes=1" : ""}`}
          icon={<PencilRuler size={22} aria-hidden />}
          title={`${l.open.topicTitle}: davom eting`}
          sub={`${l.open.answered}/${l.open.total} javob berilgan`}
        />
      )}
      {!!l.quick.length && (
        <div className="border-t border-line first:border-t-0" data-testid="quick-home">
          {l.quick.map((t) => (
            <QuickRow key={t.id} t={t} />
          ))}
        </div>
      )}
      {!!l.weekly.length && (
        <div className="border-t border-line first:border-t-0" data-testid="weekly-home">
          {l.weekly.map((t) => (
            <WeeklyRow key={t.id} t={t} now={now} />
          ))}
        </div>
      )}
      {!!l.mocks.length && (
        <div className="border-t border-line first:border-t-0" data-testid="mock-home">
          {l.mocks.map((t) => (
            <MockRow key={t.id} t={t} now={now} />
          ))}
        </div>
      )}
    </Block>
  );
}

function Done({ l }: { l: Lists }) {
  if (!l.done.length) return null;
  return (
    <Block
      title="Topshirilgan"
      flush
      testId="done-tests"
      action={
        <Link to="/results" className="text-sm font-semibold text-link">
          Natijalar
        </Link>
      }
    >
      {l.done.map((r) => (
        <TestRow
          key={r.key}
          to={r.to}
          icon={<BarChart3 size={22} aria-hidden />}
          title={r.title}
          sub={[r.kind, r.at && formatDay(r.at)].filter(Boolean).join(" · ")}
          value={r.score}
        />
      ))}
    </Block>
  );
}

/** "Mashq → Testlar" (ilova-03): hozir ishlanadigani tepada, topshirilgani pastda */
export function TestsTab() {
  const l = useLists();
  if (l.pending) return <Skeleton className="mx-4 h-40" />;
  const nothing = !l.open && !l.quick.length && !l.weekly.length && !l.mocks.length && !l.done.length;
  return (
    <>
      {nothing && <EmptyState title="Hozircha test yoʻq" hint="Ustoz test yuborsa botda xabar keladi." />}
      <Available l={l} />
      <Done l={l} />
      {l.hasWeekly && (
        <Block flush>
          <Link to="/weekly" className="tap block">
            <List>
              <Row
                icon={<Trophy size={22} aria-hidden />}
                title="Haftalik testlar va reyting"
                value={<ChevronRight size={18} className="text-hint" aria-hidden />}
              />
            </List>
          </Link>
        </Block>
      )}
    </>
  );
}
