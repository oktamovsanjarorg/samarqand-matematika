import type { AdminOfflineTestDetail, OfflineAbsentResult, OfflineAbsentRow } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { Button } from "../ui";

function Row(p: { r: OfflineAbsentRow; on: boolean; toggle: () => void }) {
  const { r } = p;
  const sent = r.notifiedAt !== null;
  return (
    <li className="flex items-center gap-2 py-1.5">
      <input
        type="checkbox"
        className="size-5"
        checked={sent || p.on}
        disabled={sent || r.parents === 0}
        onChange={p.toggle}
        aria-label={r.name}
      />
      <span className="min-w-0 flex-1 truncate">{r.name}</span>
      {sent ? (
        <span className="flex items-center gap-0.5 text-xs font-semibold text-success">
          <Check size={12} /> xabar ketdi
        </span>
      ) : (
        r.parents === 0 && <span className="text-xs text-hint">ota-onasi ulanmagan</span>
      )}
    </li>
  );
}

function NoteField(p: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block space-y-1 text-sm font-semibold">
      <span>Izoh (ixtiyoriy)</span>
      <textarea
        value={p.value}
        onChange={(e) => p.onChange(e.target.value)}
        maxLength={300}
        rows={2}
        placeholder="Masalan: dushanba kuni qayta topshiradi"
        className="w-full rounded-xl border border-hint/25 bg-section p-3 text-sm font-normal"
      />
    </label>
  );
}

/** Testga kelmaganlar (guruhi bor testda); "Umumiy" qatori va oyna shu so'rovni baham ko'radi */
export function useAbsent(t: AdminOfflineTestDetail) {
  return useQuery({
    queryKey: ["offline-absent", t.id],
    queryFn: () => api.get<OfflineAbsentRow[]>(`/admin/offline-tests/${t.id}/absent`),
    enabled: !!t.groupName,
  });
}

/**
 * T-283 (ustoz so'rovi 4): testga kelmagan guruh a'zolari. Ustoz belgilab, izoh yozib, ota-onalariga
 * ogohlantirish yuboradi. Har o'quvchiga bir marta; ota-onasi ulanmaganlar belgilanmaydi
 */
export function AbsentNotice({ t }: { t: AdminOfflineTestDetail }) {
  const qc = useQueryClient();
  const key = ["offline-absent", t.id];
  const list = useAbsent(t);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [note, setNote] = useState("");
  const rows = list.data ?? [];
  const todo = rows.filter((r) => !r.notifiedAt && r.parents > 0 && !off.has(r.userId));
  const send = useMutation({
    mutationFn: () =>
      api.post<OfflineAbsentResult>(`/admin/offline-tests/${t.id}/absent-notices`, {
        userIds: todo.map((r) => r.userId),
        note: note.trim() || undefined,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  if (!t.groupName || !rows.length) return null;
  const toggle = (id: string) =>
    setOff((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  return (
    <div className="space-y-3" data-testid="offline-absent">
      <p className="text-sub text-hint">
        Testga kelmaganlar: {rows.length}. {t.groupName} guruhidan natijasi yoʻq oʻquvchilar
      </p>
      <ul className="divide-y divide-hint/10 text-sm">
        {rows.map((r) => (
          <Row key={r.userId} r={r} on={!off.has(r.userId)} toggle={() => toggle(r.userId)} />
        ))}
      </ul>
      <NoteField value={note} onChange={setNote} />
      <Button onClick={() => send.mutate()} busy={send.isPending} disabled={!todo.length}>
        Ota-onalariga ogohlantirish ({todo.length})
      </Button>
      {send.data && (
        <p className="text-sm text-success" role="status">
          {send.data.students} ta oʻquvchining ota-onasiga yuborildi
          {send.data.parents ? ` (${send.data.parents} ta xabar yetdi)` : ""}
        </p>
      )}
      {send.error && <p className="text-sm text-danger">{send.error.message}</p>}
    </div>
  );
}
