import {
  keepOrder,
  matchesSearch,
  time,
  type AdminParentLink,
  type ParentLinkStatus,
  type SortOption,
} from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { StatusTabs } from "../components/ReviewParts";
import { ParentLinkCard } from "../components/students/ParentLinkCard";
import { BackLink } from "../components/BackNav";
import { Badge, EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { SearchBox } from "../components/SearchBox";
import { SortMenu } from "../components/SortMenu";
import { useSort } from "../lib/sort";

/** T-320: ota-ona so'rovlarini saralash; standart: serverdagi tartib (shubhalilar birinchi) */
const PARENT_SORTS: SortOption<AdminParentLink>[] = [
  keepOrder("Shubhalilar birinchi"),
  { id: "parent", label: "Ota-ona ismi", value: (l) => l.parentName, dir: "asc" },
  { id: "child", label: "Farzand ismi", value: (l) => l.studentName, dir: "asc" },
  { id: "created", label: "Soʻrov sanasi", value: (l) => time(l.createdAt), dir: "desc" },
  { id: "reviewed", label: "Koʻrib chiqilgan sana", value: (l) => time(l.reviewedAt), dir: "desc" },
];

/** T-301: ota-ona ismi, username, farzand ismi yoki telefon bo'yicha topilganlar */
function Links({
  all,
  q,
  sort,
}: {
  all: AdminParentLink[];
  q: string;
  sort: (r: AdminParentLink[]) => AdminParentLink[];
}) {
  const rows = sort(all).filter((l) =>
    matchesSearch([l.parentName, l.parentUsername, l.studentName, l.phone], q),
  );
  if (!rows.length) return <p className="text-sm text-hint">Qidiruv boʻyicha topilmadi</p>;
  return (
    <ul className="space-y-2">
      {rows.map((l) => (
        <ParentLinkCard key={l.id} link={l} />
      ))}
    </ul>
  );
}

export function ParentsPage() {
  const [status, setStatus] = useState<ParentLinkStatus>("PENDING");
  const [q, setQ] = useState("");
  const sort = useSort("parents", PARENT_SORTS);
  const list = useQuery({
    queryKey: ["parent-links", status],
    queryFn: () => api.get<AdminParentLink[]>(`/admin/parent-links?status=${status}`),
  });

  return (
    <div className="space-y-4">
      <BackLink to="/students" label="Bot foydalanuvchilar" />
      <PageTitle title="Ota-onalar" />
      <StatusTabs value={status} onChange={setStatus} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[12rem] flex-1">
          <SearchBox value={q} onChange={setQ} placeholder="Ota-ona, farzand ismi yoki telefon" />
        </div>
        <SortMenu sort={sort} />
      </div>
      {list.isPending && <SkeletonList />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && (
        <EmptyState
          title="Soʻrov yoʻq"
          hint="Oʻquvchi botda /ota yozib, havolani ota-onasiga yuboradi. Soʻrovlar shu yerga tushadi"
        />
      )}
      {!!list.data?.length && <Links all={list.data} q={q} sort={sort.apply} />}
      {status === "PENDING" && sort.option.keep && list.data?.some((l) => l.flags.length > 0) && (
        <Badge tone="danger">Shubha belgisi borlar roʻyxat boshida</Badge>
      )}
    </div>
  );
}
