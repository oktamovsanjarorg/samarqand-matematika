import type { AdminGroupRow } from "@samarqand/shared";
import { useSearchParams } from "react-router-dom";
import { GroupLink } from "../components/BackNav";
import { Attendance } from "../components/groups/Attendance";
import { AttendanceMonthReport } from "../components/groups/AttendanceMonth";
import { Chip, EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { useGroups } from "../lib/groups";

function GroupPicker(p: { groups: AdminGroupRow[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Guruh">
      {p.groups.map((g) => (
        <Chip key={g.id} on={g.id === p.value} onClick={() => p.onChange(g.id)}>
          {g.name} <span className="opacity-60">{g.studentCount}</span>
        </Chip>
      ))}
    </div>
  );
}

/** Davomat (T-209): guruh tanlanadi va shu yerning o'zida belgilanadi; guruh sahifasiga kirish shart emas */
export function AttendancePage() {
  const list = useGroups();
  const [params, setParams] = useSearchParams();
  const groups = list.data?.filter((g) => g.isActive) ?? [];
  const current = groups.find((g) => g.id === params.get("group")) ?? groups[0];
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
          <AttendanceMonthReport groupId={current.id} groupName={current.name} />
        </>
      )}
    </div>
  );
}
