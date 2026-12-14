import { ChevronRight, FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ImportForm } from "../components/offline/ImportForm";
import { OfflineFind } from "../components/offline/OfflineFind";
import { OfflineRanking } from "../components/offline/OfflineRanking";
import { Badge, EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { fmtDay, fmtScore, useOfflineTests } from "../lib/offline";
import { ListBar } from "../components/SortMenu";
import { useSort } from "../lib/sort";
import { OFFLINE_SORTS } from "../lib/sorts";

const TABS = [
  { id: "tests", label: "Testlar" },
  { id: "ranking", label: "Reyting" },
] as const;

function TestList() {
  const list = useOfflineTests();
  const [q, setQ] = useState("");
  return (
    <>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Oʻquvchini barcha testlardan qidirish"
        aria-label="Oʻquvchini barcha testlardan qidirish"
        className="min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-base"
      />
      {q.trim().length >= 2 ? (
        <OfflineFind q={q} />
      ) : (
        <>
          <ImportForm />
          <Tests list={list} />
        </>
      )}
    </>
  );
}

function Tests({ list }: { list: ReturnType<typeof useOfflineTests> }) {
  const sort = useSort("offline", OFFLINE_SORTS);
  return (
    <>
      {(list.data?.length ?? 0) > 1 && <ListBar sort={sort} />}
      {list.isPending && <SkeletonList rows={3} />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && (
        <EmptyState title="Hali yuklanmagan" hint="Skaner yoki Excel natijasini yuklang" />
      )}
      <ul className="space-y-2">
        {sort.apply(list.data ?? []).map((t) => (
          <li key={t.id}>
            <Link
              to={`/offline/${t.id}`}
              className="tap card flex items-center gap-3"
              data-testid="offline-test"
            >
              <FileSpreadsheet size={24} className="shrink-0 text-brand" />
              {/* Telefonda: ma'lumot tepada (o'raladi), nishonlar o'z qatorida pastda: matnni siqmaydi */}
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{t.title}</p>
                <p className="break-words text-sm text-hint">
                  {fmtDay(t.date)}
                  {t.groupName ? ` · ${t.groupName}` : ""} · {t.questionCount} savol · {t.count} qatnashchi
                </p>
                <div className="mt-1.5 flex min-w-0 flex-wrap gap-1.5 empty:hidden">
                  {!t.publishedAt && <Badge tone="accent">eʼlon qilinmagan</Badge>}
                  {t.matched < t.count && <Badge tone="danger">{t.count - t.matched} moslanmagan</Badge>}
                  {t.avgScore !== null && (
                    <Badge tone="brand">{`oʻrtacha ${fmtScore(t.avgScore)}/${t.scaleMax}`}</Badge>
                  )}
                </div>
              </div>
              <ChevronRight size={18} className="shrink-0 text-hint" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Offline (qog'ozdagi) testlar: yuklash, ro'yxat va reyting (T-182) */
export function OfflineListPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("tests");
  return (
    <div className="space-y-4">
      <PageTitle title="Offline testlar" />
      <div className="flex gap-1 rounded-xl bg-section p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-10 flex-1 rounded-lg px-3 text-sm font-semibold ${tab === t.id ? "bg-brand text-white" : "text-hint"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "tests" ? <TestList /> : <OfflineRanking />}
    </div>
  );
}
