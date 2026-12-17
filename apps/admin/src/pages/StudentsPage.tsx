import type { AdminStudentRow, StudentFilter } from "@samarqand/shared";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ExportButton } from "../components/ExportButton";
import { ManualAdd } from "../components/students/ManualAdd";
import { Inbox } from "../components/students/Inbox";
import { StudentRow } from "../components/students/StudentRow";
import { GroupRail, type RailItem } from "../components/groups/GroupRail";
import { Chip, EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { activeGroups, bumpGroupUsage, byUsage, readGroupUsage, useGroups } from "../lib/groups";
import { exportStudents } from "../lib/students-export";
import { useSort, type SortState } from "../lib/sort";
import type { ExportFormat } from "../lib/download";
import { STUDENT_SORTS } from "../lib/students-sort";
import { byWho, countWho, parseWho, type Who } from "../lib/students-who";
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
 * Guruh tanlovi elementlari: "Hammasi", guruhlar, "Guruhsiz". T-297: ko'p bosilgan guruh oldinda. Tartib
 * sahifa ochilganda olinadi, bosganda ro'yxat sakramasin
 */
function useGroupItems(): [RailItem[], (id: string) => void] {
  const groups = useGroups();
  const [usage] = useState(readGroupUsage);
  const items: RailItem[] = [
    { id: "", name: "Hammasi" },
    ...byUsage(activeGroups(groups.data), usage).map((g) => ({
      id: g.id,
      name: g.name,
      count: g.studentCount,
    })),
    { id: "none", name: "Guruhsiz" },
  ];
  return [items, (id) => id && id !== "none" && bumpGroupUsage(id)];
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

/**
 * T-298, T-387: "Hammasi"da ota-onalar ham keladi. Sanoq qatori o'zi almashtirgich: bir bosishda faqat
 * o'quvchilar yoki faqat ota-onalar. Ota-onalar bo'lmasa (to'lov tabi yoki guruh tanlangan) oddiy sanoq
 */
function WhoSwitch({
  rows,
  who,
  onChange,
}: {
  rows: AdminStudentRow[];
  who: Who;
  onChange: (w: Who) => void;
}) {
  const n = countWho(rows);
  if (!n.parents && who === "all") return <p className="text-xs text-hint">{n.students} ta oʻquvchi</p>;
  const opts: [Who, string, number][] = [
    ["all", "Hammasi", rows.length],
    ["students", "Oʻquvchilar", n.students],
    ["parents", "Ota-onalar", n.parents],
  ];
  return (
    <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Kimlar koʻrinadi">
      {opts.map(([w, label, count]) => (
        <Chip key={w} on={who === w} onClick={() => onChange(w)}>
          {label} <span className="font-normal tabular-nums">{count}</span>
        </Chip>
      ))}
    </div>
  );
}

function StudentList(p: {
  list: UseQueryResult<AdminStudentRow[]>;
  filter: ListFilter;
  who: Who;
  onWho: (w: Who) => void;
  showGroup: boolean;
  sort: (rows: AdminStudentRow[]) => AdminStudentRow[];
}) {
  const { list } = p;
  if (list.isPending) return <SkeletonList />;
  if (list.isError) return <ErrorState message={list.error.message} onRetry={() => list.refetch()} />;
  const shown = byWho(list.data, p.who);
  if (!list.data.length)
    return (
      <EmptyState
        title={EMPTY[p.filter]}
        hint="Oʻquvchilar botdan ilovani ochganda shu yerda paydo boʻladi"
      />
    );
  return (
    <>
      <WhoSwitch rows={list.data} who={p.who} onChange={p.onWho} />
      {!shown.length ? (
        <EmptyState
          title={p.who === "parents" ? "Ota-ona topilmadi" : "Oʻquvchi topilmadi"}
          hint={
            p.who === "parents" ? "Ota-onalar «Hammasi» tabida, guruh tanlanmaganda koʻrinadi" : undefined
          }
        />
      ) : (
        <ul className="card divide-y divide-hint/10 py-0">
          {p.sort(shown).map((s) => (
            <StudentRow key={s.id} s={s} showGroup={p.showGroup} />
          ))}
        </ul>
      )}
    </>
  );
}

/** Qidiruv, saralash va yuklab olish (ro'yxat bo'sh bo'lsa yuklab olish yo'q) */
function ListTools(p: {
  q: string;
  onQ: (q: string) => void;
  sort: SortState<AdminStudentRow>;
  onExport?: (f: ExportFormat) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex min-h-11 min-w-[12rem] flex-1 items-center gap-2 rounded-xl border border-hint/25 bg-section px-3">
        <Search size={16} className="text-hint" />
        <input
          value={p.q}
          onChange={(e) => p.onQ(e.target.value)}
          placeholder="Ism, username yoki telefon"
          className="w-full bg-transparent text-sm outline-none"
        />
      </label>
      <SortMenu sort={p.sort} />
      {p.onExport && <ExportButton onExport={p.onExport} />}
    </div>
  );
}

/** Guruh, to'lov tabi va "kimlar" (T-387) URL'da; boshqa parametrlar (saralash) saqlanadi. Bo'sh qiymat o'chiriladi */
function withParam(prev: URLSearchParams, key: string, value: string) {
  const next = new URLSearchParams(prev);
  if (value) next.set(key, value);
  else next.delete(key);
  return next;
}

/** T-387: to'lov tabi, kimlar va guruh URL'da: havola va "orqaga" shu ko'rinishni ochadi */
function useListParams() {
  // T-127: bosh sahifadan ?filter=expiring yoki ?filter=new bilan kelinadi
  const [params, setParams] = useSearchParams();
  const asked = params.get("filter");
  const set = (key: string, value: string) =>
    setParams((prev) => withParam(prev, key, value), { replace: true });
  const filter: ListFilter = asked === "unpaid" || asked === "expiring" || asked === "paid" ? asked : "all";
  return {
    params,
    asked,
    filter,
    setFilter: (f: ListFilter) => set("filter", f === "all" ? "" : f),
    who: parseWho(params.get("who")),
    setWho: (w: Who) => set("who", w === "all" ? "" : w),
    group: params.get("group") ?? "",
    setGroup: (g: string) => set("group", g),
  };
}

/** O'quvchilar (T-185): ko'rib chiqish kerak bo'lganlar, guruh bo'yicha ro'yxat, belgilar */
export function StudentsPage() {
  const { params, asked, filter, setFilter, who, setWho, group, setGroup } = useListParams();
  const groups = useGroups();
  const [groupItems, bump] = useGroupItems();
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
  const rows = list.data;
  const exportRows = rows?.length
    ? (f: ExportFormat) => exportStudents(sort.apply(byWho(rows, who)), filter, f)
    : undefined;
  return (
    <div className="space-y-4">
      <PageTitle title="Bot foydalanuvchilar">
        <FilterTabs value={filter} onChange={setFilter} />
      </PageTitle>
      <ManualAdd
        groups={groups.data ?? []}
        defaultGroup={group === "none" ? "" : group}
        startOpen={params.get("add") === "1"}
      />
      <Inbox groups={groups.data ?? []} open={asked === "new"} />
      <GroupRail
        label="Guruhlar"
        items={groupItems}
        value={group}
        onChange={(id) => {
          bump(id);
          setGroup(id);
        }}
      >
        <ListTools q={q} onQ={setQ} sort={sort} onExport={exportRows} />
        <StudentList
          list={list}
          filter={filter}
          who={who}
          onWho={setWho}
          showGroup={group === "" || group === "none"}
          sort={sort.apply}
        />
      </GroupRail>
    </div>
  );
}
