import { matchesSearch, type AdminGroupRow, type SortOption } from "@samarqand/shared";
import { Block, EmptyState, ErrorState, IconButton, Tag } from "@samarqand/ui";
import { ChevronRight, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { NewGroupSheet } from "../components/groups/NewGroupSheet";
import { SearchBox } from "../components/SearchBox";
import { SortMenu } from "../components/SortMenu";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { SkeletonList } from "../components/ui";
import { activeGroups, useGroups } from "../lib/groups";
import { lessonToday, nextLesson } from "../lib/group-schedule";
import { loadSession } from "../lib/session";
import { useSort } from "../lib/sort";

/** T-320: guruhlarni saralash (faol va tugatilganlar alohida saralanadi) */
const GROUP_SORTS: SortOption<AdminGroupRow>[] = [
  { id: "name", label: "Nomi", value: (g) => g.name, dir: "asc" },
  { id: "size", label: "Oʻquvchilar soni", value: (g) => g.studentCount, dir: "desc" },
  { id: "today", label: "Bugun belgilanmaganlar", value: (g) => g.markedToday, dir: "asc" },
  { id: "price", label: "Oylik narx", value: (g) => g.priceUzs, dir: "desc" },
];

const sub = (g: AdminGroupRow) => {
  const when = g.isActive ? nextLesson(g.schedule) : null;
  return `${g.studentCount} oʻquvchi${when ? `, ${when}` : g.schedule ? "" : ", jadval yozilmagan"}`;
};

/** Belgi faqat e'tibor kerak bo'lsa: tugatilgan yoki bugungi darsda davomat olingan */
function Mark({ g, today }: { g: AdminGroupRow; today: boolean }) {
  if (!g.isActive) return <Tag>Tugatilgan</Tag>;
  if (today && g.markedToday) return <Tag tone="ok">Olindi</Tag>;
  return null;
}

/** Bugungi darsda davomat olinmagan bo'lsa qator yonida tugma (qisman bo'lsa "belgilangan/jami") */
function MarkButton({ g }: { g: AdminGroupRow }) {
  return (
    <Link
      to={`/groups/${g.id}`}
      aria-label={`${g.name}: davomat`}
      className="tap inline-flex min-h-10 shrink-0 items-center rounded-ctl bg-brand px-3.5 text-sm font-semibold text-white"
    >
      {g.markedTodayCount > 0 ? `${g.markedTodayCount}/${g.studentCount}` : "Davomat"}
    </Link>
  );
}

function GroupItem({ g, today = false }: { g: AdminGroupRow; today?: boolean }) {
  const action = today && g.isActive && !g.markedToday;
  return (
    <li className="relative flex items-center gap-2 pr-4 before:absolute before:left-4 before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden">
      <Link
        to={`/groups/${g.id}`}
        data-testid="group"
        className="tap flex min-h-row min-w-0 flex-1 items-center gap-3 py-2.5 pl-4"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-[550] leading-snug">{g.name}</span>
          <span className="block text-sub text-hint">{sub(g)}</span>
        </span>
        <Mark g={g} today={today} />
        {!action && <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-hint" />}
      </Link>
      {action && <MarkButton g={g} />}
    </li>
  );
}

function Section(p: { title: string; rows: AdminGroupRow[]; today?: boolean; children?: ReactNode }) {
  if (!p.rows.length) return null;
  return (
    <Block title={p.title} flush>
      <ul className="pb-1">
        {p.rows.map((g) => (
          <GroupItem key={g.id} g={g} today={p.today} />
        ))}
      </ul>
    </Block>
  );
}

/** R-07 (panel-03): bugun darsi borlar tepada, keyin boshqa kunlar; tugatilganlar yig'ilgan (qidirilganda ochiq) */
function GroupLists({ found, q }: { found: AdminGroupRow[]; q: string }) {
  if (!found.length) return <p className="px-4 text-sub text-hint md:px-0">Qidiruv boʻyicha topilmadi</p>;
  const active = activeGroups(found);
  const done = found.filter((g) => !g.isActive);
  const today = active.filter((g) => lessonToday(g.schedule));
  return (
    <>
      <Section title="Bugun" rows={today} today />
      <Section
        title={today.length ? "Boshqa kunlar" : "Guruhlar"}
        rows={active.filter((g) => !today.includes(g))}
      />
      {done.length > 0 && (
        <details
          className="bg-section md:rounded-block"
          data-testid="finished-groups"
          open={q.trim() ? true : undefined}
        >
          <summary className="tap flex min-h-row cursor-pointer items-center px-4 text-sub font-semibold text-hint">
            Tugatilgan guruhlar ({done.length})
          </summary>
          <ul className="pb-1">
            {done.map((g) => (
              <GroupItem key={g.id} g={g} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

/** Offline guruhlar (T-054, R-07). T-296: tugatilganlari pastda. T-301: nomi yoki jadvali bo'yicha qidiruv */
export function GroupsPage() {
  const list = useGroups();
  const [q, setQ] = useState("");
  const [params, setParams] = useSearchParams();
  const sort = useSort("groups", GROUP_SORTS);
  const all = list.data ?? [];
  const found = sort.apply(all.filter((g) => matchesSearch([g.name, g.schedule], q)));
  const live = activeGroups(all);
  const students = live.reduce((s, g) => s + g.studentCount, 0);
  const open = params.get("yangi") === "1";
  const setOpen = (v: boolean) => setParams(v ? { yangi: "1" } : {}, { replace: !v });
  return (
    <Bleed>
      <PageHead title="Guruhlar" sub={list.data && `${live.length} ta guruh, ${students} oʻquvchi`}>
        <IconButton label="Yangi guruh" icon={<Plus size={22} />} onClick={() => setOpen(true)} />
      </PageHead>
      <NewGroupSheet
        open={open}
        onClose={() => setOpen(false)}
        teacher={loadSession()?.user.role === "TEACHER"}
      />
      {list.isPending && <SkeletonList rows={3} />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && (
        <EmptyState
          title="Guruh yoʻq"
          hint="Offline darslar guruhini oching: davomat va toʻlov shu guruh boʻyicha yuritiladi"
        />
      )}
      {all.length > 0 && (
        <>
          <div className="flex flex-wrap items-center gap-2 px-4 md:px-0">
            <div className="min-w-[12rem] flex-1">
              <SearchBox value={q} onChange={setQ} placeholder="Guruh nomi yoki jadvali" />
            </div>
            <SortMenu sort={sort} />
          </div>
          <GroupLists found={found} q={q} />
        </>
      )}
    </Bleed>
  );
}
