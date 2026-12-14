import { ERROR_CODES, type AdminStudentRow } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError, api } from "../../lib/api";
import { Button } from "../ui";
import { StudentLink } from "../BackNav";

function AssignedName({ userId, name }: { userId: string | null; name: string }) {
  const cls = "font-semibold text-success";
  if (!userId) return <span className={cls}>{name}</span>;
  return (
    <StudentLink id={userId} className={`${cls} hover:underline`}>
      {name}
    </StudentLink>
  );
}

interface Props {
  testId: string;
  resultId: string;
  userName: string | null;
  userId: string | null;
  rowName: string;
  /** T-388: natija o'quvchi/ota-onaga yuborilgan bo'lsa — tuzatish xabari ketadi */
  notifiedAt?: string | null;
}

type Target = { userId: string | null; swap?: boolean };

function useAssign(p: Props, done: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (t: Target) => api.patch(`/admin/offline-tests/${p.testId}/results/${p.resultId}`, t),
    onSuccess: () => {
      done();
      void qc.invalidateQueries({ queryKey: ["offline"] });
    },
  });
}

const linkCls = "text-xs text-hint underline";

/** Band o'quvchi: xato matni va "Almashtirish" (ikki qator egalari almashadi) */
function TakenError(p: { error: Error | null; onSwap: () => void; busy: boolean }) {
  if (!p.error) return null;
  const taken = p.error instanceof ApiError && p.error.code === ERROR_CODES.RESULT_TAKEN;
  return (
    <div className="space-y-1">
      <p className="text-xs text-danger">{p.error.message}</p>
      {taken && (
        <Button variant="ghost" className="min-h-8 px-2 text-xs" onClick={p.onSwap} busy={p.busy}>
          Almashtirish
        </Button>
      )}
    </div>
  );
}

function StudentSearch(p: Props & { onCancel?: () => void; done: () => void }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const set = useAssign(p, p.done);
  const found = useQuery({
    queryKey: ["students", "all", q],
    queryFn: () => api.get<AdminStudentRow[]>(`/admin/students?filter=all&q=${encodeURIComponent(q)}`),
    enabled: q.trim().length >= 2,
  });
  const pick = (userId: string) => {
    setPicked(userId);
    set.mutate({ userId });
  };
  return (
    <div className="min-w-48 space-y-1">
      <span className="flex items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Oʻquvchini qidiring"
          aria-label={`${p.rowName}: oʻquvchi`}
          className="min-h-9 w-full rounded-lg border border-hint/25 bg-section px-2 text-xs"
        />
        {p.onCancel && (
          <button type="button" onClick={p.onCancel} className={linkCls}>
            bekor
          </button>
        )}
      </span>
      {p.notifiedAt && (
        <p className="text-xs text-hint">
          Natija yuborilgan: eski egasiga tuzatish, yangisiga natija avtomatik ketadi.
        </p>
      )}
      {found.data?.slice(0, 5).map((s) => (
        <Button
          key={s.id}
          variant="ghost"
          className="min-h-8 px-2 text-xs"
          onClick={() => pick(s.id)}
          busy={set.isPending}
        >
          {s.fullName ?? s.telegramName}
          {s.phone ? ` · ${s.phone}` : ""}
        </Button>
      ))}
      {found.data?.length === 0 && <p className="text-xs text-hint">Topilmadi</p>}
      <TakenError
        error={set.error}
        busy={set.isPending}
        onSwap={() => set.mutate({ userId: picked, swap: true })}
      />
    </div>
  );
}

/** Qatorga o'quvchini biriktirish, boshqasiga o'tkazish (T-388) yoki ajratish */
export function AssignStudent(p: Props) {
  const [editing, setEditing] = useState(false);
  const detach = useAssign(p, () => undefined);
  if (!p.userName) return <StudentSearch {...p} done={() => undefined} />;
  if (editing)
    return <StudentSearch {...p} onCancel={() => setEditing(false)} done={() => setEditing(false)} />;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <AssignedName userId={p.userId} name={p.userName} />
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={linkCls}
        aria-label={`${p.rowName}: boshqasiga`}
      >
        boshqasiga
      </button>
      <button
        type="button"
        onClick={() => detach.mutate({ userId: null })}
        className={linkCls}
        aria-label={`${p.rowName}: ajratish`}
      >
        ajratish
      </button>
      {detach.error && <span className="text-xs text-danger">{detach.error.message}</span>}
    </span>
  );
}
