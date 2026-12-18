import type { AdminGroupRow, AdminStudentRow, MergeCandidateRow, StudentMergeDone } from "@samarqand/shared";
import { Avatar, Button } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { loadSession } from "../../lib/session";
import { StudentLink } from "../BackNav";

/** T-276: birlashtirilgandan keyin ro'yxat tepasida turadigan qisqa xabar */
export const mergedNote = (name: string, r: StudentMergeDone) =>
  `${name} roʻyxatdagi «${r.name}» (${r.group ?? "guruhsiz"}) bilan birlashtirildi`;

const chip = "tap min-h-10 rounded-full bg-soft px-3.5 text-sub font-semibold disabled:opacity-50";

function useActions(s: AdminStudentRow, onMerged: (note: string) => void) {
  const qc = useQueryClient();
  const done = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["students"] }),
      qc.invalidateQueries({ queryKey: ["groups"] }),
      qc.invalidateQueries({ queryKey: ["dashboard"] }),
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
    <div className="space-y-2 rounded-ctl bg-soft p-3" data-testid="merge-candidates">
      <p className="text-sub font-semibold">
        {p.list.some((c) => c.claimed)
          ? "Oʻquvchi roʻyxatdagi yozuv menman dedi. Tasdiqlaysizmi?"
          : "Roʻyxatingizda oʻxshash oʻquvchi bor. Shu oʻquvchimi?"}
      </p>
      <ul className="space-y-1.5">
        {p.list.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-[650]">{c.fullName}</p>
              {c.claimed && <p className="text-cap text-success">✓ Oʻquvchi oʻzi shu yozuvni tanladi</p>}
              <p className="truncate text-sub text-hint">
                {[c.group ?? "guruhsiz", c.phone].filter(Boolean).join(" · ")}
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => p.onPick(c.id)}
              disabled={p.busy}
              aria-label={`Ha, ${c.fullName}`}
            >
              Ha, shu
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-cap text-hint">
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
    <div>
      <p className="mb-1.5 text-sub font-semibold">
        {p.other ? "Boshqa odam boʻlsa, guruhini tanlang:" : "Guruhi"}
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={`${p.name}: guruh`}>
        {p.groups.map((g) => (
          <button key={g.id} type="button" className={chip} disabled={p.busy} onClick={() => p.onPick(g.id)}>
            {g.name}
          </button>
        ))}
        <button
          type="button"
          className={`${chip} text-hint`}
          aria-label="Guruhsiz qabul qilish"
          disabled={p.busy}
          onClick={() => p.onPick(null)}
        >
          Guruhsiz
        </button>
      </div>
    </div>
  );
}

function Head({ s, name }: { s: AdminStudentRow; name: string }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar id={s.id} name={name} />
      <div className="min-w-0 flex-1">
        <StudentLink id={s.id} className="block break-words font-[650]">
          {name}
        </StudentLink>
        <p className="text-sub text-hint">
          {[s.fullName ? "Yangi oʻquvchi" : "ismini hali yozmagan", formatDate(s.createdAt)].join(", ")}
        </p>
        <p className="text-sub text-hint">
          {[s.phone, s.username && `@${s.username}`].filter(Boolean).join(" · ")}
        </p>
      </div>
      {s.phone && (
        <a
          href={`tel:${s.phone}`}
          aria-label={`${name}: qoʻngʻiroq`}
          className="tap grid h-11 w-11 shrink-0 place-items-center text-brand"
        >
          <Phone size={20} aria-hidden="true" />
        </a>
      )}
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
    <li className="space-y-3 bg-section px-4 py-3.5 md:rounded-block" data-testid="newcomer">
      <Head s={s} name={name} />
      {list.length > 0 && <Candidates list={list} busy={a.busy} onPick={(id) => a.merge.mutate(id)} />}
      <GroupChoices
        name={name}
        groups={groups}
        other={list.length > 0}
        busy={a.busy}
        onPick={(g) => a.accept.mutate(g)}
      />
      <div className="flex flex-wrap justify-end gap-4 text-sub font-semibold text-hint">
        <button type="button" className="min-h-tap" onClick={() => a.block.mutate()} disabled={a.busy}>
          Begona: bloklash
        </button>
        {teacher && (
          <button type="button" className="min-h-tap" onClick={() => a.remove.mutate()} disabled={a.busy}>
            Oʻchirish
          </button>
        )}
      </div>
      {a.error && <p className="text-sub text-danger">{a.error.message}</p>}
    </li>
  );
}
