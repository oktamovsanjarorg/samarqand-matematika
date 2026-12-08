import { groupInput, matchesSearch, type AdminGroupRow, type SortOption } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, UsersRound } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { activeGroups, useGroups } from "../lib/groups";
import { ScheduleHint } from "../components/groups/ScheduleHint";
import { SearchBox } from "../components/SearchBox";
import { SortMenu } from "../components/SortMenu";
import { useSort } from "../lib/sort";

/** T-320: guruhlarni saralash (faol va tugatilganlar alohida saralanadi) */
const GROUP_SORTS: SortOption<AdminGroupRow>[] = [
  { id: "name", label: "Nomi", value: (g) => g.name, dir: "asc" },
  { id: "size", label: "Oʻquvchilar soni", value: (g) => g.studentCount, dir: "desc" },
  { id: "today", label: "Bugun belgilanmaganlar", value: (g) => g.markedToday, dir: "asc" },
  { id: "price", label: "Oylik narx", value: (g) => g.priceUzs, dir: "desc" },
];

const field = "min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm";

function NewGroup() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [schedule, setSchedule] = useState("");
  const input = { name, schedule: schedule.trim() || null };
  const create = useMutation({
    mutationFn: () => api.post("/admin/groups", input),
    onSuccess: () => {
      setName("");
      setSchedule("");
      void qc.invalidateQueries({ queryKey: ["groups"] });
    },
  });
  return (
    <section className="card grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Guruh nomi"
        aria-label="Guruh nomi"
        className={field}
      />
      <input
        value={schedule}
        onChange={(e) => setSchedule(e.target.value)}
        placeholder="Jadval, masalan: Du/Chor/Ju 14:00"
        aria-label="Jadval"
        className={field}
      />
      {schedule.trim() && (
        <div className="sm:col-span-3 sm:row-start-2">
          <ScheduleHint schedule={schedule} />
        </div>
      )}
      <Button
        onClick={() => create.mutate()}
        busy={create.isPending}
        disabled={!groupInput.safeParse(input).success}
      >
        Qoʻshish
      </Button>
      {create.error && <p className="text-sm text-danger sm:col-span-3">{create.error.message}</p>}
    </section>
  );
}

function GroupItem({ g }: { g: AdminGroupRow }) {
  return (
    <li>
      <Link to={`/groups/${g.id}`} className="tap card flex items-center gap-3" data-testid="group">
        <UsersRound size={24} className={g.isActive ? "text-brand" : "text-hint"} />
        <div className="min-w-0 flex-1">
          <p className="font-bold">{g.name}</p>
          <p className="flex flex-wrap gap-x-4 text-sm text-hint">
            <span>{g.schedule ?? "Jadval yozilmagan"}</span>
            <span>{g.studentCount} oʻquvchi</span>
          </p>
        </div>
        {!g.isActive && <Badge>Tugatilgan</Badge>}
        <ChevronRight size={18} className="text-hint" />
      </Link>
    </li>
  );
}

/** Topilgan guruhlar: faollari yuqorida, tugatilganlari yig'ilgan bo'limda (qidirilganda ochiq) */
function GroupLists({ found, q }: { found: AdminGroupRow[]; q: string }) {
  const active = activeGroups(found);
  const done = found.filter((g) => !g.isActive);
  if (!found.length) return <p className="text-sm text-hint">Qidiruv boʻyicha topilmadi</p>;
  return (
    <>
      <ul className="space-y-2">
        {active.map((g) => (
          <GroupItem key={g.id} g={g} />
        ))}
      </ul>
      {done.length > 0 && (
        <details className="space-y-2" data-testid="finished-groups" open={q.trim() ? true : undefined}>
          <summary className="tap cursor-pointer py-2 text-sm font-semibold text-hint">
            Tugatilgan guruhlar ({done.length})
          </summary>
          <ul className="space-y-2">
            {done.map((g) => (
              <GroupItem key={g.id} g={g} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

/** Offline guruhlar (T-054). T-296: tugatilganlari pastda. T-301: nomi yoki jadvali bo'yicha qidiruv */
export function GroupsPage() {
  const list = useGroups();
  const [q, setQ] = useState("");
  const sort = useSort("groups", GROUP_SORTS);
  const found = sort.apply((list.data ?? []).filter((g) => matchesSearch([g.name, g.schedule], q)));
  return (
    <div className="space-y-4">
      <PageTitle title="Guruhlar" />
      <NewGroup />
      {list.isPending && <SkeletonList rows={3} />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && <EmptyState title="Guruh yoʻq" hint="Offline darslar guruhini qoʻshing" />}
      {!!list.data?.length && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-[12rem] flex-1">
              <SearchBox value={q} onChange={setQ} placeholder="Guruh nomi yoki jadvali" />
            </div>
            <SortMenu sort={sort} />
          </div>
          <GroupLists found={found} q={q} />
        </>
      )}
    </div>
  );
}
