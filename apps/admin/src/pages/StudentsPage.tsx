import type { AdminStudentRow, StudentFilter } from "@samarqand/shared";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ExportButton } from "../components/ExportButton";
import { ManualAdd } from "../components/students/ManualAdd";
import { Inbox } from "../components/students/Inbox";
import { StudentRow } from "../components/students/StudentRow";
import { Chip, EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { activeGroups, bumpGroupUsage, byUsage, readGroupUsage, useGroups } from "../lib/groups";
import { exportStudents } from "../lib/students-export";
import { useSort } from "../lib/sort";
import { STUDENT_SORTS } from "../lib/students-sort";
import { SortMenu } from "../components/SortMenu";

type ListFilter = Exclude<StudentFilter, "new">;
const TABS: Record<ListFilter, string> = {
  all: "Hammasi",
  paid: "Toʻlagan",
  unpaid: "Toʻlamagan",
  expiring: "Tugayotgan",
};
const EMPTY: Record<ListFilter, string> = {
  all: "Hech kim topilmadi",
  paid: "Hozir obunasi faol oʻquvchi yoʻq",
  unpaid: "Hamma toʻlagan",
  expiring: "Yaqin kunlarda obunasi tugaydigan oʻquvchi yoʻq",
};

/**
 * Guruh chiplari. T-297: ko'p bosilgan guruh oldinda. Tartib sahifa ochilganda olinadi, bosganda
 * chiplar sakramasin
 */
function GroupChips({ value, onChange }: { value: string; onChange: (g: string) => void }) {
  const groups = useGroups();
  const [usage] = useState(readGroupUsage);
  const pick = (id: string) => {
    bumpGroupUsage(id);
    onChange(id);
  };
  return (
    <div className="flex gap-2 overflow-x-auto pb-1" aria-label="Guruhlar">
      <Chip on={!value} onClick={() => onChange("")}>
        Hammasi
      </Chip>
      {byUsage(activeGroups(groups.data), usage).map((g) => (
        <Chip key={g.id} on={value === g.id} onClick={() => pick(g.id)}>
          {g.name} <span className="font-normal tabular-nums">{g.studentCount}</span>
        </Chip>
      ))}
      <Chip on={value === "none"} onClick={() => onChange("none")}>
        Guruhsiz
      </Chip>
    </div>
  );
}

function FilterTabs({ value, onChange }: { value: ListFilter; onChange: (f: ListFilter) => void }) {
  return (
    <div className="flex max-w-full overflow-x-auto rounded-xl bg-section p-1" role="tablist">
      {(["all", "paid", "unpaid", "expiring"] as const).map((f) => (
        <button
          key={f}
          type="button"
          role="tab"
          aria-selected={value === f}
          onClick={() => onChange(f)}
          className={`min-h-10 shrink-0 rounded-lg px-3 text-sm font-semibold ${value === f ? "bg-brand text-white" : "text-hint"}`}
        >
          {TABS[f]}
        </button>
      ))}
    </div>
  );
}

/** T-298: "Hammasi"da ota-onalar ham bo'lsa alohida sanaladi */
function Count({ rows }: { rows: AdminStudentRow[] }) {
  const parents = rows.filter((r) => r.role === "PARENT").length;
  return (
    <p className="text-xs text-hint">
      {rows.length - parents} ta oʻquvchi{parents ? `, ${parents} ta ota-ona` : ""}
    </p>
  );
}

function StudentList(p: {
  list: UseQueryResult<AdminStudentRow[]>;
  filter: ListFilter;
  showGroup: boolean;
  sort: (rows: AdminStudentRow[]) => AdminStudentRow[];
}) {
  const { list } = p;
  if (list.isPending) return <SkeletonList />;
  if (list.isError) return <ErrorState message={list.error.message} onRetry={() => list.refetch()} />;
  if (!list.data.length)
    return (
      <EmptyState
        title={EMPTY[p.filter]}
        hint="Oʻquvchilar botdan ilovani ochganda shu yerda paydo boʻladi"
      />
    );
  return (
    <>
      <Count rows={list.data} />
      <ul className="card divide-y divide-hint/10 py-0">
        {p.sort(list.data).map((s) => (
          <StudentRow key={s.id} s={s} showGroup={p.showGroup} />
        ))}
      </ul>
    </>
  );
}

/** Guruh tanlovi URL'da; boshqa parametrlar (saralash) saqlanadi */
function withGroup(prev: URLSearchParams, g: string) {
  const next = new URLSearchParams(prev);
  if (g) next.set("group", g);
  else next.delete("group");
  return next;
}

/** O'quvchilar (T-185): ko'rib chiqish kerak bo'lganlar, guruh bo'yicha ro'yxat, belgilar */
export function StudentsPage() {
  // T-127: bosh sahifadan ?filter=expiring yoki ?filter=new bilan kelinadi
  const [params, setParams] = useSearchParams();
  const asked = params.get("filter");
  const [filter, setFilter] = useState<ListFilter>(
    asked === "unpaid" || asked === "expiring" || asked === "paid" ? asked : "all",
  );
  const group = params.get("group") ?? "";
  const groups = useGroups();
  const sort = useSort("students", STUDENT_SORTS);
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim());
  const list = useQuery({
    queryKey: ["students", filter, query, group],
    queryFn: () =>
      api.get<AdminStudentRow[]>(
        `/admin/students?filter=${filter}&q=${encodeURIComponent(query)}&group=${encodeURIComponent(group)}`,
      ),
  });
  return (
    <div className="space-y-4">
      <PageTitle title="Oʻquvchilar">
        <FilterTabs value={filter} onChange={setFilter} />
      </PageTitle>
      <ManualAdd
        groups={groups.data ?? []}
        defaultGroup={group === "none" ? "" : group}
        startOpen={params.get("add") === "1"}
      />
      <Inbox groups={groups.data ?? []} open={asked === "new"} />
      <GroupChips
        value={group}
        onChange={(g) => setParams((prev) => withGroup(prev, g), { replace: true })}
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-h-11 min-w-[12rem] flex-1 items-center gap-2 rounded-xl border border-hint/25 bg-section px-3">
          <Search size={16} className="text-hint" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ism, username yoki telefon"
            className="w-full bg-transparent text-sm outline-none"
          />
        </label>
        <SortMenu sort={sort} />
        {!!list.data?.length && (
          <ExportButton onExport={(f) => exportStudents(sort.apply(list.data), filter, f)} />
        )}
      </div>
      <StudentList
        list={list}
        filter={filter}
        showGroup={group === "" || group === "none"}
        sort={sort.apply}
      />
    </div>
  );
}
