import { matchesSearch, TRASH_DAYS, TRASH_LABELS, type TrashRow } from "@samarqand/shared";
import { Chips } from "@samarqand/ui";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  UserRound,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { MathText } from "../components/MathText";
import { Bleed, PageHead } from "../components/today/LinkRow";
import { EmptyState, ErrorState, SkeletonList } from "../components/ui";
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

const ICONS: Record<TrashRow["entity"], LucideIcon> = {
  Student: UserRound,
  Group: UsersRound,
  OfflineTest: FileSpreadsheet,
  ParentLink: UsersRound,
  Course: BookOpen,
  Topic: BookOpen,
  Lesson: BookOpen,
  Question: HelpCircle,
};

function Row({ r }: { r: TrashRow }) {
  const qc = useQueryClient();
  const refresh = () => Promise.all(AFTER.map((queryKey) => qc.invalidateQueries({ queryKey })));
  const restore = useMutation({
    mutationFn: () => api.post(`/admin/trash/${r.id}/restore`, {}),
    onSuccess: () => void refresh(),
  });
  const Icon = ICONS[r.entity] ?? FileText;
  return (
    <li
      className="space-y-2 px-4 py-2.5 before:hidden [&:not(:first-child)]:border-t [&:not(:first-child)]:border-line"
      data-testid="trash-row"
    >
      <div className="flex items-center gap-3">
        <Icon size={20} aria-hidden="true" className="shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          {r.entity === "Question" ? (
            <MathText text={r.title} className="line-clamp-2 font-[550]" />
          ) : (
            <p className="font-[550] leading-snug">{r.title}</p>
          )}
          <p className="text-sub text-hint">
            {TRASH_LABELS[r.entity]}, yana {daysLeft(r.expiresAt)} kun
          </p>
          {r.place && <p className="text-cap text-hint">{r.place}</p>}
          <p className="text-cap text-hint">
            {r.deletedBy ?? "Nomaʼlum"} · {formatDate(r.deletedAt)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => restore.mutate()}
          disabled={restore.isPending}
          className="tap min-h-11 shrink-0 px-1 text-sub font-semibold text-link disabled:opacity-40"
        >
          Tiklash
        </button>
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

/** Turlar bo'yicha chip: faqat qutida bor turlar, bittadan ko'p bo'lsa */
function EntityFilter(p: { rows: TrashRow[]; value: string; onChange: (v: string) => void }) {
  const kinds = [...new Set(p.rows.map((r) => r.entity))];
  if (kinds.length < 2) return null;
  const options = [
    { value: "", label: "Hammasi" },
    ...kinds.map((k) => ({ value: k as string, label: TRASH_LABELS[k] })),
  ];
  return <Chips label="Turi" options={options} value={p.value} onChange={p.onChange} />;
}

/** Axlat qutisi (T-099, T-260, FR-U05): o'chirilgan kontent, offline test va ota-ona ulanishini tiklash */
export function TrashPage() {
  const list = useQuery({ queryKey: KEY, queryFn: () => api.get<TrashRow[]>("/admin/trash") });
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const sort = useSort("trash", TRASH_SORTS);
  const all = list.data ?? [];
  // Turdagi oxirgi yozuv tiklansa filtr bo'sh ro'yxatda qolib ketmasin
  const active = all.some((r) => r.entity === kind) ? kind : "";
  const rows = sort
    .apply(all)
    .filter((r) => !active || r.entity === active)
    .filter((r) => matchesSearch([r.title, r.place, TRASH_LABELS[r.entity]], q));
  return (
    <Bleed className="lg:max-w-2xl">
      <PageHead title="Axlat qutisi" sub={`${TRASH_DAYS} kundan keyin butunlay oʻchadi`} />
      {list.isPending && <SkeletonList rows={3} />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && (
        <EmptyState title="Axlat qutisi boʻsh" hint="Biror narsa oʻchirilsa, shu yerda paydo boʻladi" />
      )}
      {all.length > 0 && (
        <>
          <EntityFilter rows={all} value={active} onChange={setKind} />
          <div className="px-4 md:px-0">
            <ListBar sort={sort}>
              <SearchBox value={q} onChange={setQ} placeholder="Nomi boʻyicha qidirish" />
            </ListBar>
          </div>
          {rows.length === 0 && <p className="px-4 text-sub text-hint">Qidiruv boʻyicha topilmadi</p>}
        </>
      )}
      {rows.length > 0 && (
        <ul className="bg-section md:rounded-block">
          {rows.map((r) => (
            <Row key={r.id} r={r} />
          ))}
        </ul>
      )}
      <p className="px-4 text-sub text-hint md:px-0">
        Oʻquvchi natijalari, toʻlovlari, davomati va ota-onalari bilan tiklanadi. Guruh oʻquvchilari va
        davomati bilan tiklanadi; shu orada boshqa guruhga oʻtgan oʻquvchi oʻsha yerda qoladi.
      </p>
    </Bleed>
  );
}
