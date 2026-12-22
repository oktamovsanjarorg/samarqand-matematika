import type { AdminStudentRow } from "@samarqand/shared";
import { EmptyState, ErrorState, IconButton, joinList, parseList, Segment } from "@samarqand/ui";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { SlidersHorizontal, UserPlus, X } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { BackFrom } from "../components/BackNav";
import { SearchBox } from "../components/SearchBox";
import { FILTER_LABELS, FilterSheet, type ListFilter } from "../components/students/FilterSheet";
import { Inbox, REVIEW_PATH } from "../components/students/Inbox";
import { ManualAdd } from "../components/students/ManualAdd";
import { StudentRow } from "../components/students/StudentRow";
import { StudentTable } from "../components/students/StudentTable";
import { UNGROUPED, UNGROUPED_LABEL, Ungrouped } from "../components/students/Ungrouped";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import type { ExportFormat } from "../lib/download";
import { activeGroups, bumpGroupUsage, byUsage, readGroupUsage, useGroups } from "../lib/groups";
import { useSort } from "../lib/sort";
import { exportStudents } from "../lib/students-export";
import { STUDENT_SORTS } from "../lib/students-sort";
import { byWho, countWho, parseWho, type Who } from "../lib/students-who";
import { useWide } from "../lib/wide";

const EMPTY: Record<ListFilter, string> = {
  all: "Hech kim topilmadi",
  paid: "Hozir obunasi faol oʻquvchi yoʻq",
  unpaid: "Hamma toʻlagan",
  archived: "Arxivda hech kim yoʻq",
};

/** Guruh tanlovi: faol guruhlar (T-297: ko'p bosilgani oldinda); "Hamma guruh" chipni MultiChips qo'shadi. Guruhsiz guruh emas (BR-S13) */
function useGroupOptions() {
  const groups = useGroups();
  const [usage] = useState(readGroupUsage);
  const options = [
    ...byUsage(activeGroups(groups.data), usage).map((g) => ({
      value: g.id,
      label: g.name,
      count: g.studentCount,
    })),
  ];
  return { groups: groups.data ?? [], options };
}

/** T-298, T-387: "Hammasi"da ota-onalar ham keladi; bir bosishda faqat o'quvchilar yoki faqat ota-onalar */
function WhoSwitch(p: { rows: AdminStudentRow[]; who: Who; onChange: (w: Who) => void }) {
  const n = countWho(p.rows);
  if (!n.parents && p.who === "all")
    return <p className="px-4 text-sub text-hint md:px-0">{n.students} ta oʻquvchi</p>;
  return (
    <Segment
      label="Kimlar koʻrinadi"
      className="mx-4 md:mx-0"
      value={p.who}
      onChange={p.onChange}
      options={[
        { value: "all", label: `Hammasi ${p.rows.length}` },
        { value: "students", label: `Oʻquvchilar ${n.students}` },
        { value: "parents", label: `Ota-onalar ${n.parents}` },
      ]}
    />
  );
}

function StudentList(p: {
  list: UseQueryResult<AdminStudentRow[]>;
  rows: AdminStudentRow[];
  filter: ListFilter;
  who: Who;
  showGroup: boolean;
  searching: boolean;
}) {
  const { list } = p;
  const wide = useWide();
  if (list.isPending) return <SkeletonList />;
  if (list.isError) return <ErrorState message={list.error.message} onRetry={() => list.refetch()} />;
  if (!list.data.length)
    return (
      <EmptyState
        title={EMPTY[p.filter]}
        hint={
          p.filter === "archived"
            ? "Oʻqishni tugatgan yoki ketgan oʻquvchini kartasidan arxivlaysiz"
            : "Oʻquvchilar botdan ilovani ochganda shu yerda paydo boʻladi"
        }
      />
    );
  if (!p.rows.length)
    return (
      <EmptyState
        title={p.who === "parents" ? "Ota-ona topilmadi" : "Oʻquvchi topilmadi"}
        hint={
          p.who === "parents" ? "Ota-onalar toʻlov va guruh tanlanmaganda koʻrinadi" : "Boshqacha qidiring"
        }
      />
    );
  if (wide) return <StudentTable rows={p.rows} />;
  return (
    <ul className="bg-section md:rounded-block">
      {p.rows.map((s) => (
        <StudentRow key={s.id} s={s} showGroup={p.showGroup} searching={p.searching} />
      ))}
    </ul>
  );
}

/** Yashirin tanlov ko'rinib tursin: qo'llangan filtr ro'yxat tepasida, bosilsa olib tashlanadi */
function Applied({ items }: { items: { label: string; clear: () => void }[] }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap gap-2 px-4 md:px-0">
      {items.map((i) => (
        <button
          key={i.label}
          type="button"
          onClick={i.clear}
          aria-label={`Filtrni olib tashlash: ${i.label}`}
          className="tap inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-brand px-3 text-sub font-semibold text-white"
        >
          {i.label}
          <X size={14} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

/** Guruh, to'lov holati va "kimlar" (T-387) URL'da; boshqa parametrlar (saralash) saqlanadi */
function withParam(prev: URLSearchParams, key: string, value: string) {
  const next = new URLSearchParams(prev);
  if (value) next.set(key, value);
  else next.delete(key);
  return next;
}

/** T-387: tanlovlar URL'da: havola va "orqaga" shu ko'rinishni ochadi */
function useListParams() {
  // T-127: bosh sahifadan ?filter=new bilan kelinadi; eski ?filter=expiring "Hammasi"ga tushadi
  const [params, setParams] = useSearchParams();
  const asked = params.get("filter");
  const set = (key: string, value: string) =>
    setParams((prev) => withParam(prev, key, value), { replace: true });
  const filter = asked && asked in FILTER_LABELS ? (asked as ListFilter) : "all";
  return {
    params,
    asked,
    filter,
    setFilter: (f: ListFilter) => set("filter", f === "all" ? "" : f),
    who: parseWho(params.get("who")),
    setWho: (w: Who) => set("who", w === "all" ? "" : w),
    // t1218: bir nechta guruh, ?group=a,b
    group: parseList(params.get("group")),
    setGroup: (g: string[]) => set("group", joinList(g)),
    closeAdd: () => set("add", ""),
  };
}

function useStudents(filter: ListFilter, query: string, group: string[]) {
  return useQuery({
    queryKey: ["students", filter, query, group],
    queryFn: () =>
      api.get<AdminStudentRow[]>(
        `/admin/students?filter=${filter}&q=${encodeURIComponent(query)}&group=${encodeURIComponent(joinList(group))}`,
      ),
  });
}

function appliedOf(url: ReturnType<typeof useListParams>, groups: { value: string; label: string }[]) {
  return [
    ...(url.filter === "all"
      ? []
      : [{ label: FILTER_LABELS[url.filter], clear: () => url.setFilter("all") }]),
    ...url.group.map((id) => ({
      label: id === UNGROUPED ? UNGROUPED_LABEL : (groups.find((o) => o.value === id)?.label ?? id),
      clear: () => url.setGroup(url.group.filter((x) => x !== id)),
    })),
  ];
}

function Head(p: { onFilter: () => void; onAdd: () => void }) {
  return (
    <PageHead title="Bot foydalanuvchilar">
      <IconButton label="Filtr va saralash" icon={<SlidersHorizontal size={22} />} onClick={p.onFilter} />
      <IconButton label="Oʻquvchi qoʻshish" icon={<UserPlus size={22} />} onClick={p.onAdd} />
    </PageHead>
  );
}

/** Bot foydalanuvchilar (T-185, R-08 panel-07): qidiruv, almashtirgich va ro'yxat; qolgani filtr oynasida */
function Students() {
  const url = useListParams();
  const { groups, options } = useGroupOptions();
  const sort = useSort("students", STUDENT_SORTS);
  const [q, setQ] = useState("");
  const [filtering, setFiltering] = useState(false);
  // T-274: bosh sahifadagi "O'quvchi qo'shish" (?add=1) oyna ochiq holda keladi
  const [adding, setAdding] = useState(url.params.get("add") === "1");
  const query = useDeferredValue(q.trim());
  const list = useStudents(url.filter, query, url.group);
  const rows = sort.apply(byWho(list.data ?? [], url.who));
  const exportRows = list.data?.length ? (f: ExportFormat) => exportStudents(rows, url.filter, f) : undefined;
  const applied = appliedOf(url, options);
  return (
    <Bleed>
      <Head onFilter={() => setFiltering(true)} onAdd={() => setAdding(true)} />
      <ManualAdd
        open={adding}
        onClose={() => {
          setAdding(false);
          url.closeAdd();
        }}
        groups={groups}
        defaultGroup={url.group.length === 1 && url.group[0] !== UNGROUPED ? (url.group[0] ?? "") : ""}
      />
      <FilterSheet
        open={filtering}
        onClose={() => setFiltering(false)}
        filter={url.filter}
        onFilter={url.setFilter}
        groups={options}
        group={url.group}
        onGroup={(ids) => {
          const added = ids.find((id) => !url.group.includes(id));
          if (added && added !== UNGROUPED) bumpGroupUsage(added);
          url.setGroup(ids);
        }}
        sort={sort}
        onExport={exportRows}
      />
      <div className="px-4 md:px-0">
        <SearchBox value={q} onChange={setQ} placeholder="Ism, username yoki telefon" />
      </div>
      {list.data && <WhoSwitch rows={list.data} who={url.who} onChange={url.setWho} />}
      <Applied items={applied} />
      <Inbox />
      <Ungrouped hidden={url.group.length > 0 || url.filter === "archived"} to={`?group=${UNGROUPED}`} />
      <StudentList
        list={list}
        rows={rows}
        filter={url.filter}
        who={url.who}
        showGroup={url.group.length !== 1 || url.group[0] === UNGROUPED}
        searching={query !== ""}
      />
    </Bleed>
  );
}

/** Eski havola (?filter=new, botdagi va bosh sahifadagi) ko'rib chiqish navbatiga o'tadi */
export function StudentsPage() {
  const [params] = useSearchParams();
  if (params.get("filter") === "new") return <Navigate to={REVIEW_PATH} replace />;
  return (
    <BackFrom label="Bot foydalanuvchilar">
      <Students />
    </BackFrom>
  );
}
