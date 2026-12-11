import type { AdminGroupRow } from "@samarqand/shared";
import { BarChart3, Check } from "lucide-react";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { GroupLink } from "../components/BackNav";
import { Attendance } from "../components/groups/Attendance";
import { Chip, EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { useGroups } from "../lib/groups";

/** T-253: qisman belgilangan guruh: hammasi emas, lekin kamida bittasi */
const partial = (g: AdminGroupRow) => !g.markedToday && g.markedTodayCount > 0;
/** Chipdagi son: qisman bo'lsa "belgilangan/jami", aks holda a'zolar soni */
const chipCount = (g: AdminGroupRow) =>
  partial(g) ? `${g.markedTodayCount}/${g.studentCount}` : g.studentCount;

function GroupPicker(p: { groups: AdminGroupRow[]; value: string; onChange: (id: string) => void }) {
  const marked = p.groups.filter((g) => g.markedToday).length;
  return (
    <div className="space-y-1">
      {/* relative: sr-only matn aylantiriladigan qatordan chiqib, sahifani kengaytirmasin */}
      <div className="relative flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Guruh">
        {p.groups.map((g) => (
          <Chip key={g.id} on={g.id === p.value} onClick={() => p.onChange(g.id)}>
            {g.markedToday && <Check size={14} className="-ml-1 mr-1 inline align-[-2px]" aria-hidden />}
            {g.name} <span className="font-normal tabular-nums">{chipCount(g)}</span>
            {g.markedToday && <span className="sr-only">, bugun belgilangan</span>}
            {partial(g) && <span className="sr-only">, bugun qisman belgilangan</span>}
          </Chip>
        ))}
      </div>
      <p className="text-sm text-hint" data-testid="marked-today">
        Bugun belgilangan: {marked}/{p.groups.length} guruh
      </p>
    </div>
  );
}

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
        <>
          <GroupPicker
            groups={groups}
            value={current.id}
            onChange={(id) => setParams({ group: id }, { replace: true })}
          />
          <Attendance
            key={current.id}
            groupId={current.id}
            title={<GroupLink id={current.id}>{current.name}</GroupLink>}
          />
          {/* T-300: oylik jadval statistikaning "Davomat" bo'limida */}
          <Link
            to={`/stats?bolim=davomat&group=${current.id}`}
            className="tap card flex items-center gap-3 font-semibold text-link"
          >
            <BarChart3 size={18} aria-hidden="true" /> Davomat statistikasi
          </Link>
        </>
      )}
    </div>
  );
}
