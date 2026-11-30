import {
  STAFF_PERMISSIONS,
  type AdminStudentRow,
  type StaffPermission,
  type StaffRow,
} from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, UserPlus } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { api } from "../../lib/api";
import { Button, SkeletonList } from "../ui";
import { PermissionPicker } from "./PermissionPicker";
import { StaffInviteCard } from "./StaffInviteCard";
import { StaffMember } from "./StaffMember";

const studentName = (s: AdminStudentRow) => s.fullName ?? s.telegramName;

/** O'quvchilar ichidan qidirib yordamchi qilish */
function AddAssistant({ onAdd, busy }: { onAdd: (id: string) => void; busy: boolean }) {
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim());
  const found = useQuery({
    queryKey: ["students", "all", query],
    queryFn: () => api.get<AdminStudentRow[]>(`/admin/students?filter=all&q=${encodeURIComponent(query)}`),
    enabled: query.length >= 2,
  });
  return (
    <div className="space-y-2">
      <label className="flex min-h-11 items-center gap-2 rounded-xl border border-hint/25 bg-section px-3">
        <Search size={16} className="text-hint" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Oʻquvchini qidiring: ism, username yoki telefon"
          aria-label="Yordamchi qidirish"
          className="w-full bg-transparent text-sm outline-none"
        />
      </label>
      {query.length >= 2 && found.data?.length === 0 && <p className="text-sm text-hint">Topilmadi</p>}
      <ul className="space-y-1">
        {found.data?.slice(0, 5).map((s) => (
          <li key={s.id} className="flex items-center gap-2 rounded-lg p-2" data-testid="staff-candidate">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold">{studentName(s)}</p>
              {s.username && <p className="text-hint">@{s.username}</p>}
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                onAdd(s.id);
                setQ("");
              }}
              busy={busy}
            >
              <UserPlus size={16} /> Yordamchi qilish
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Yordamchilar (T-086): bo'limlari ustoz belgilaganicha (T-199); tarif, karta va xodimlar faqat ustozda */
export function StaffSection() {
  const qc = useQueryClient();
  const staff = useQuery({ queryKey: ["staff"], queryFn: () => api.get<StaffRow[]>("/admin/staff") });
  const opts = {
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["staff"] }),
        qc.invalidateQueries({ queryKey: ["students"] }),
      ]),
  };
  // T-199: yangi yordamchining huquqlari (havola va qidiruv uchun bitta tanlov), boshida hammasi
  const [perms, setPerms] = useState<StaffPermission[]>([...STAFF_PERMISSIONS]);
  const add = useMutation({
    mutationFn: (userId: string) => api.post("/admin/staff", { userId, permissions: perms }),
    ...opts,
  });
  const remove = useMutation({ mutationFn: (id: string) => api.del(`/admin/staff/${id}`), ...opts });
  const error = add.error ?? remove.error;
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-bold">Yordamchilar</h2>
        <p className="text-sm text-hint">
          Har bir yordamchiga qaysi boʻlimlar ochiqligini belgilang. Tariflar, karta, tushum, jurnal, eʼlon va
          yordamchilar faqat ustozda. Yordamchi admin panelga botdagi /admin orqali kiradi.
        </p>
      </div>
      {staff.isPending && <SkeletonList rows={2} />}
      <ul className="space-y-2">
        {staff.data?.map((r) => (
          <StaffMember key={r.id} r={r} onRemove={() => remove.mutate(r.id)} busy={remove.isPending} />
        ))}
      </ul>
      <div className="space-y-3 rounded-xl bg-hint/5 p-3" data-testid="staff-new">
        <p className="font-semibold">Yangi yordamchi qoʻshish</p>
        <PermissionPicker value={perms} onChange={setPerms} label="1. Qaysi boʻlimlar ochiq boʻladi" />
        <p className="text-sm font-semibold">2. Havola yuboring yoki botdagi odamni tanlang</p>
        <StaffInviteCard permissions={perms} />
        <p className="text-sm text-hint">Yoki botdan foydalanayotgan odamni qidiring:</p>
        <AddAssistant onAdd={(id) => add.mutate(id)} busy={add.isPending} />
      </div>
      {error && <p className="text-sm text-danger">{error.message}</p>}
    </section>
  );
}
