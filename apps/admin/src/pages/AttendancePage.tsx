import type { AdminGroupRow } from "@samarqand/shared";
import { BarChart3, Check } from "lucide-react";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { GroupLink } from "../components/BackNav";
import { Attendance } from "../components/groups/Attendance";
import { GroupRail, type RailItem } from "../components/groups/GroupRail";
import { EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { useGroups } from "../lib/groups";

/** T-253: qisman belgilangan guruh: hammasi emas, lekin kamida bittasi */
const partial = (g: AdminGroupRow) => !g.markedToday && g.markedTodayCount > 0;
/** Chipdagi son: qisman bo'lsa "belgilangan/jami", aks holda a'zolar soni */
const chipCount = (g: AdminGroupRow) =>
  partial(g) ? `${g.markedTodayCount}/${g.studentCount}` : g.studentCount;

/** Guruh tanlovi elementlari: ✓ bugun belgilangan, son: qisman bo'lsa "belgilangan/jami" */
const railItems = (groups: AdminGroupRow[]): RailItem[] =>
  groups.map((g) => ({
    id: g.id,
    name: g.name,
    icon: g.markedToday ? <Check size={14} className="shrink-0" aria-hidden /> : undefined,
    count: chipCount(g),
    sr: g.markedToday ? ", bugun belgilangan" : partial(g) ? ", bugun qisman belgilangan" : undefined,
  }));

/** Tanlangan guruh: manzildagi, bo'lmasa bugun hali belgilanmagan birinchisi (T-217), bo'lmasa birinchisi */
function pick(groups: AdminGroupRow[], id: string | null): AdminGroupRow | undefined {
  return groups.find((g) => g.id === id) ?? groups.find((g) => !g.markedToday) ?? groups[0];
}

/** Davomat (T-209): guruh tanlanadi va shu yerning o'zida belgilanadi; guruh sahifasiga kirish shart emas */
export function AttendancePage() {
  const list = useGroups();
  const [params, setParams] = useSearchParams();
  const groups = list.data?.filter((g) => g.isActive) ?? [];
  const current = pick(groups, params.get("group"));
  // Tanlov manzilga yoziladi: saqlangach guruh "belgilangan" bo'lsa ham sahifa boshqa guruhga sakramaydi
  const chosen = params.get("group");
  const currentId = current?.id;
  useEffect(() => {
    if (currentId && !chosen) setParams({ group: currentId }, { replace: true });
  }, [currentId, chosen, setParams]);
  return (
    <div className="space-y-4">
      <PageTitle title="Davomat" />
      {list.isPending && <SkeletonList rows={3} />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.isSuccess && !current && (
        <EmptyState
          title="Guruh yoʻq"
          hint="Davomat guruh boʻyicha qilinadi: avval «Guruhlar» boʻlimida guruh qoʻshing"
        />
      )}
      {current && (
        <GroupRail
          label="Guruh"
          items={railItems(groups)}
          value={current.id}
          onChange={(id) => setParams({ group: id }, { replace: true })}
          footer={
            <p className="text-sm text-hint lg:px-2 lg:pt-1 lg:text-xs" data-testid="marked-today">
              Bugun belgilangan: {groups.filter((g) => g.markedToday).length}/{groups.length} guruh
            </p>
          }
        >
          <Attendance
            key={current.id}
            groupId={current.id}
            title={<GroupLink id={current.id}>{current.name}</GroupLink>}
            side={
              <Link
                to={`/groups/${current.id}?jadval=oy`}
                className="tap inline-flex min-h-11 items-center px-1 text-sub font-semibold text-link"
              >
                Oylik jadval
              </Link>
            }
          />
          {/* T-300: oylik jadval statistikaning "Davomat" bo'limida */}
          <Link
            to={`/stats?bolim=davomat&group=${current.id}`}
            className="tap card flex items-center gap-3 font-semibold text-link"
          >
            <BarChart3 size={18} aria-hidden="true" /> Davomat statistikasi
          </Link>
        </GroupRail>
      )}
    </div>
  );
}
