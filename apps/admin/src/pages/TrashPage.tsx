import { matchesSearch, TRASH_DAYS, TRASH_LABELS, type TrashRow } from "@samarqand/shared";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw } from "lucide-react";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { MathText } from "../components/MathText";
import { Badge, Button, EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { loadSession } from "../lib/session";
import { TREE_KEY } from "../lib/content";
import { SearchBox } from "../components/SearchBox";
import { ListBar } from "../components/SortMenu";
import { useSort } from "../lib/sort";
import { TRASH_SORTS } from "../lib/sorts";
import { formatDate } from "../lib/labels";

const KEY = ["trash"];
const DAY = 86_400_000;

function daysLeft(expiresAt: string) {
  return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / DAY));
}

/** Tiklangan yozuv ko'rinadigan ro'yxatlar yangilanadi (T-260: offline test va ota-ona ham) */
const AFTER = [
  KEY,
  TREE_KEY,
  ["questions"],
  ["offline"],
  ["parent-links"],
  ["students"],
  ["student"],
  ["groups"],
];

function Row({ r }: { r: TrashRow }) {
  const qc = useQueryClient();
  const refresh = () => Promise.all(AFTER.map((queryKey) => qc.invalidateQueries({ queryKey })));
  const restore = useMutation({
    mutationFn: () => api.post(`/admin/trash/${r.id}/restore`, {}),
    onSuccess: () => void refresh(),
  });
  return (
    <li className="space-y-2 px-4 py-3" data-testid="trash-row">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{TRASH_LABELS[r.entity]}</Badge>
            {r.entity === "Question" ? (
              <MathText text={r.title} className="line-clamp-2 text-sm font-semibold" />
            ) : (
              <b className="text-sm">{r.title}</b>
            )}
          </div>
          {r.place && <p className="text-xs text-hint">{r.place}</p>}
          <p className="text-xs text-hint">
            {r.deletedBy ?? "Nomaʼlum"} · {formatDate(r.deletedAt)} · {daysLeft(r.expiresAt)} kundan keyin
            butunlay oʻchadi
          </p>
        </div>
        <Button variant="secondary" busy={restore.isPending} onClick={() => restore.mutate()}>
          <RotateCcw size={16} /> Tiklash
        </Button>
      </div>
      {loadSession()?.user.role === "TEACHER" && (
        <ConfirmDelete
          label="Butunlay oʻchirish"
          testId="trash-purge"
          path={`/admin/trash/${r.id}`}
          warning={<>«{r.title}» axlat qutisidan ham oʻchadi.</>}
          onDone={refresh}
        />
      )}
      {restore.error && (
        <p className="text-sm text-danger" role="alert">
          {restore.error.message}
        </p>
      )}
    </li>
  );
}

/** Axlat qutisi (T-099, T-260, FR-U05): o'chirilgan kontent, offline test va ota-ona ulanishini tiklash */
export function TrashPage() {
  const list = useQuery({ queryKey: KEY, queryFn: () => api.get<TrashRow[]>("/admin/trash") });
  const [q, setQ] = useState("");
  const sort = useSort("trash", TRASH_SORTS);
  const rows = sort
    .apply(list.data ?? [])
    .filter((r) => matchesSearch([r.title, r.place, TRASH_LABELS[r.entity]], q));
  return (
    <div className="space-y-4">
      <PageTitle title="Axlat qutisi" />
      <p className="text-sm text-hint">
        Oʻchirilgan oʻquvchi, guruh, offline test, ota-ona ulanishi, kurs, mavzu, dars va savollar{" "}
        {TRASH_DAYS} kun shu yerda turadi. Oʻquvchi natijalari, toʻlovlari, davomati va ota-onalari bilan
        tiklanadi. Guruh oʻquvchilari va davomati bilan tiklanadi; shu orada boshqa guruhga oʻtgan oʻquvchi
        oʻsha yerda qoladi.
      </p>
      {list.isPending && <SkeletonList rows={3} />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && (
        <EmptyState title="Axlat qutisi boʻsh" hint="Biror narsa oʻchirilsa, shu yerda paydo boʻladi" />
      )}
      {!!list.data?.length && (
        <ListBar sort={sort}>
          <SearchBox value={q} onChange={setQ} placeholder="Nomi boʻyicha qidirish" />
        </ListBar>
      )}
      {!!list.data?.length && rows.length === 0 && (
        <p className="text-sm text-hint">Qidiruv boʻyicha topilmadi</p>
      )}
      {rows.length > 0 && (
        <ul className="card divide-y divide-hint/10 p-0">
          {rows.map((r) => (
            <Row key={r.id} r={r} />
          ))}
        </ul>
      )}
    </div>
  );
}
