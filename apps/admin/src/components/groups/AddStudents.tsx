import type { AdminStudentRow } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { archiveText } from "../../lib/archive";
import { Button } from "../ui";

/** Nomzod holati (T-244): qo'shiladigan amal shu bo'yicha */
function hint(s: AdminStudentRow): string {
  if (s.blocked) return "Bloklangan: guruhga qoʻshib boʻlmaydi";
  if (!s.acceptedAt) return "Yangi: qoʻshilganda qabul qilinadi";
  if (s.archived) return `${archiveText(s.archived)}. Qoʻshilsa arxivdan chiqadi`;
  if (s.groupName) return `Hozir: ${s.groupName}`;
  return s.phone ?? "Guruhsiz";
}

function Candidate(p: { s: AdminStudentRow; busy: boolean; onAdd: () => void }) {
  const { s } = p;
  // Boshqa guruhdagi o'quvchi bir bosishda ko'chib ketmasin: avval tasdiq (T-244)
  const [confirm, setConfirm] = useState(false);
  const action = () => {
    if (s.groupId && !confirm) setConfirm(true);
    else p.onAdd();
  };
  return (
    <li className="space-y-2 py-2" data-testid="candidate">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{s.fullName ?? s.telegramName}</p>
          <p className="text-xs text-hint">{hint(s)}</p>
        </div>
        {!s.blocked && !confirm && (
          <Button variant="secondary" onClick={action} busy={p.busy}>
            {!s.acceptedAt ? "Qabul qilib qoʻshish" : s.groupId ? "Koʻchirish" : "Qoʻshish"}
          </Button>
        )}
      </div>
      {confirm && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-accent/10 p-2 text-sm">
          <span className="flex-1">«{s.groupName}» guruhidan chiqib, shu guruhga oʻtadi</span>
          <Button onClick={action} busy={p.busy}>
            Ha, koʻchirish
          </Button>
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            Yoʻq
          </Button>
        </div>
      )}
    </li>
  );
}

/** Qidirib o'quvchi qo'shish; boshqa guruhdagi o'quvchi tasdiq bilan shu guruhga ko'chadi */
export function AddStudents({ groupId }: { groupId: string }) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const found = useQuery({
    queryKey: ["students", "all", q],
    queryFn: () => api.get<AdminStudentRow[]>(`/admin/students?filter=all&q=${encodeURIComponent(q)}`),
    enabled: q.trim().length >= 2,
  });
  const add = useMutation({
    mutationFn: (userId: string) => api.post(`/admin/groups/${groupId}/students`, { userIds: [userId] }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["groups"] });
      void qc.invalidateQueries({ queryKey: ["students"] });
    },
  });
  const rows = found.data?.filter((s) => s.groupId !== groupId) ?? [];
  return (
    <section className="space-y-2 bg-section px-4 py-3.5 md:rounded-block">
      <h2 className="text-block">Oʻquvchi qoʻshish</h2>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Ism, username yoki telefon"
        aria-label="Oʻquvchini qidirish"
        className="min-h-btn w-full rounded-ctl border border-field bg-section px-3 text-base outline-none focus:border-2 focus:border-link"
      />
      {found.data && rows.length === 0 && (
        <p className="text-sm text-hint">{found.data.length ? "Topilganlar shu guruhda" : "Topilmadi"}</p>
      )}
      <ul className="divide-y divide-hint/10">
        {rows.map((s) => (
          <Candidate
            key={s.id}
            s={s}
            busy={add.isPending && add.variables === s.id}
            onAdd={() => add.mutate(s.id)}
          />
        ))}
      </ul>
      {add.error && <p className="text-sm text-danger">{add.error.message}</p>}
    </section>
  );
}
