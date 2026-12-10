import {
  keepOrder,
  matchesSearch,
  PARENT_FLAGS,
  time,
  type AdminParentLink,
  type ParentLinkStatus,
  type SortOption,
} from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, MessageCircle, Phone } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { RejectForm, StatusTabs } from "../components/ReviewParts";
import { Badge, Button, EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { formatDate } from "../lib/labels";
import { StudentLink } from "../components/BackNav";
import { SearchBox } from "../components/SearchBox";
import { ConfirmDelete } from "../components/ConfirmDelete";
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

/** Tasdiqlangan ota-onani ajratish (T-207, BR-S09) */
function Unlink({ link, onDone }: { link: AdminParentLink; onDone: () => Promise<unknown> }) {
  const qc = useQueryClient();
  return (
    <ConfirmDelete
      label="Ota-onani ajratish"
      testId="unlink-parent"
      path={`/admin/parent-links/${link.id}`}
      final={false}
      confirmLabel="Ha, ajratish"
      warning={
        <>
          {link.parentName} va «{link.studentName}» ulanishi uziladi: ota-ona farzandining natija va
          toʻlovlarini endi koʻrmaydi. Qayta soʻrov yuborsa, yana sizning tasdigʻingizga tushadi. Ulanish 30
          kun axlat qutisida turadi.
        </>
      }
      onDone={() =>
        Promise.all([
          onDone(),
          qc.invalidateQueries({ queryKey: ["students"] }),
          qc.invalidateQueries({ queryKey: ["student"] }),
        ])
      }
    />
  );
}

function LinkTitle({ link }: { link: AdminParentLink }) {
  return (
    <div>
      <p className="font-bold">
        {link.parentName} <span className="text-hint">→</span>{" "}
        <StudentLink id={link.studentId} className="text-link underline underline-offset-2">
          {link.studentName}
        </StudentLink>
      </p>
      <p className="text-xs text-hint">
        {link.parentUsername ? `@${link.parentUsername} · ` : ""}
        {formatDate(link.createdAt)}
      </p>
    </div>
  );
}

function LinkCard({ link }: { link: AdminParentLink }) {
  const qc = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const done = () => qc.invalidateQueries({ queryKey: ["parent-links"] });
  const approve = useMutation({
    mutationFn: () => api.post(`/admin/parent-links/${link.id}/approve`),
    onSuccess: done,
  });

  return (
    <li className="card space-y-3" data-testid="parent-link">
      <LinkTitle link={link} />
      <div className="flex flex-wrap items-center gap-x-6 text-sm font-semibold text-link">
        <a href={`tel:${link.phone}`} className="flex min-h-11 items-center gap-1">
          <Phone size={14} aria-hidden="true" /> {link.phone}
        </a>
        <Link to={`/messages/${link.parentId}`} className="flex min-h-11 items-center gap-1">
          <MessageCircle size={14} aria-hidden="true" /> Xabar yozish
        </Link>
      </div>
      {link.flags.length > 0 && (
        <ul className="space-y-1">
          {link.flags.map((f) => (
            <li key={f} className="flex items-center gap-2 text-sm text-danger">
              <AlertTriangle size={14} /> {PARENT_FLAGS[f]}
            </li>
          ))}
        </ul>
      )}
      {link.status === "APPROVED" && <Unlink link={link} onDone={done} />}
      {link.status === "REJECTED" && link.rejectReason && (
        <p className="text-sm text-hint">Sabab: {link.rejectReason}</p>
      )}
      {link.status === "PENDING" && (
        <div className="space-y-2">
          <p className="text-xs text-hint">
            Raqamga qoʻngʻiroq qilib, haqiqatan ota-onasi ekanini tekshiring.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => approve.mutate()} busy={approve.isPending}>
              Tasdiqlash
            </Button>
            <Button variant="secondary" onClick={() => setRejecting((v) => !v)}>
              Rad etish
            </Button>
          </div>
          {rejecting && (
            <RejectForm
              url={`/admin/parent-links/${link.id}/reject`}
              placeholder="Sabab (ota-onaga yuboriladi)"
              onDone={done}
            />
          )}
          {approve.error && <p className="text-sm text-danger">{approve.error.message}</p>}
        </div>
      )}
    </li>
  );
}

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
        <LinkCard key={l.id} link={l} />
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
