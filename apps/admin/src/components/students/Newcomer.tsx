import type { AdminGroupRow, AdminStudentRow, MergeCandidateRow, StudentMergeDone } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2, UsersRound } from "lucide-react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { loadSession } from "../../lib/session";
import { Avatar, Button } from "../ui";
import { StudentLink } from "../BackNav";

/** T-276: birlashtirilgandan keyin ro'yxat tepasida turadigan qisqa xabar */
export const mergedNote = (name: string, r: StudentMergeDone) =>
  `${name} roʻyxatdagi «${r.name}» (${r.group ?? "guruhsiz"}) bilan birlashtirildi`;

const chip =
  "tap min-h-10 rounded-full border border-hint/25 bg-section px-3.5 text-sm font-semibold disabled:opacity-50";

function useActions(s: AdminStudentRow, onMerged: (note: string) => void) {
  const qc = useQueryClient();
  const done = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["students"] }),
      qc.invalidateQueries({ queryKey: ["groups"] }),
    ]);
  const accept = useMutation({
    mutationFn: (groupId: string | null) => api.post(`/admin/students/${s.id}/accept`, { groupId }),
    onSuccess: done,
  });
  const merge = useMutation({
    mutationFn: (manualId: string) =>
      api.post<StudentMergeDone>(`/admin/students/${s.id}/merge`, { manualId }),
    onSuccess: (r) => {
      onMerged(mergedNote(s.fullName ?? s.telegramName, r));
      return done();
    },
  });
  const block = useMutation({
    mutationFn: () => api.post(`/admin/students/${s.id}/block`, { blocked: true, reason: "Begona" }),
    onSuccess: done,
  });
  const remove = useMutation({ mutationFn: () => api.del(`/admin/students/${s.id}`), onSuccess: done });
  const all = [accept, merge, block, remove];
  return {
    accept,
    merge,
    block,
    remove,
    busy: all.some((m) => m.isPending),
    error: all.find((m) => m.error)?.error ?? null,
  };
}

/** T-276 (BR-S10): ismi o'xshash qo'lda kiritilgan yozuvlar; birlashtirishni ustoz o'zi tanlaydi */
function Candidates(p: { list: MergeCandidateRow[]; busy: boolean; onPick: (id: string) => void }) {
  return (
    <div
      className="space-y-2 rounded-xl border border-brand/25 bg-brand/5 p-3"
      data-testid="merge-candidates"
    >
      <p className="flex items-center gap-1.5 text-sm font-bold">
        <Link2 size={16} className="text-brand" />{" "}
        {p.list.some((c) => c.claimed)
          ? "Oʻquvchi roʻyxatdagi yozuv menman dedi. Tasdiqlaysizmi?"
          : "Roʻyxatingizda oʻxshash oʻquvchi bor. Shu oʻquvchimi?"}
      </p>
      <ul className="space-y-1.5">
        {p.list.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-section px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{c.fullName}</p>
              {c.claimed && (
                <p className="text-xs font-bold text-success">✓ Oʻquvchi oʻzi shu yozuvni tanladi</p>
              )}
              <p className="truncate text-xs text-hint">
                {[c.group ?? "guruhsiz", c.phone].filter(Boolean).join(" · ")}
              </p>
            </div>
            <Button onClick={() => p.onPick(c.id)} disabled={p.busy} aria-label={`Ha, ${c.fullName}`}>
              Ha, shu
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-hint">
        «Ha, shu» bosilsa ustoz yozgan ism, guruh, davomat, natijalar va ota-onalar shu oʻquvchiga oʻtadi.
      </p>
    </div>
  );
}

function GroupChoices(p: {
  name: string;
  groups: AdminGroupRow[];
  other: boolean;
  busy: boolean;
  onPick: (id: string | null) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-hint">
        <UsersRound size={14} /> {p.other ? "Boshqa odam boʻlsa, guruhini tanlang:" : "Guruhini tanlang:"}
      </p>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${p.name}: guruh`}>
        {p.groups.map((g) => (
          <button key={g.id} type="button" className={chip} disabled={p.busy} onClick={() => p.onPick(g.id)}>
            {g.name}
          </button>
        ))}
        <button
          type="button"
          className={`${chip} text-hint`}
          disabled={p.busy}
          onClick={() => p.onPick(null)}
        >
          Guruhsiz qabul qilish
        </button>
      </div>
    </div>
  );
}

/** Botdan yangi kirgan o'quvchi: o'xshash yozuv bo'lsa avval "Shu o'quvchimi?", keyin guruh, bloklash, o'chirish */
export function Newcomer(p: {
  s: AdminStudentRow;
  groups: AdminGroupRow[];
  onMerged: (note: string) => void;
}) {
  const { s, groups } = p;
  const teacher = loadSession()?.user.role === "TEACHER";
  const a = useActions(s, p.onMerged);
  const similar = useQuery({
    queryKey: ["students", "similar", s.id],
    queryFn: () => api.get<MergeCandidateRow[]>(`/admin/students/${s.id}/similar`),
  });
  const name = s.fullName ?? s.telegramName;
  const list = similar.data ?? [];
  return (
    <li className="card space-y-3" data-testid="newcomer">
      <div className="flex items-center gap-3">
        <Avatar name={name} />
        <div className="min-w-0">
          <StudentLink id={s.id} className="font-bold text-link hover:underline">
            {name}
          </StudentLink>
          <p className="text-xs text-hint">
            {[s.fullName ? null : "ismini hali yozmagan", s.phone, s.username && `@${s.username}`]
              .filter(Boolean)
              .join(" · ")}
            {` · kirgan ${formatDate(s.createdAt)}`}
          </p>
        </div>
      </div>
      {list.length > 0 && <Candidates list={list} busy={a.busy} onPick={(id) => a.merge.mutate(id)} />}
      <GroupChoices
        name={name}
        groups={groups}
        other={list.length > 0}
        busy={a.busy}
        onPick={(g) => a.accept.mutate(g)}
      />
      <div className="flex flex-wrap justify-end gap-1 border-t border-hint/10 pt-2">
        <Button variant="ghost" onClick={() => a.block.mutate()} disabled={a.busy}>
          Begona: bloklash
        </Button>
        {teacher && (
          <Button variant="ghost" onClick={() => a.remove.mutate()} disabled={a.busy}>
            Oʻchirish
          </Button>
        )}
      </div>
      {a.error && <p className="text-sm text-danger">{a.error.message}</p>}
    </li>
  );
}
