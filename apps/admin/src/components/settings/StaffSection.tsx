import {
  STAFF_PERMISSIONS,
  type AdminStudentRow,
  type StaffPermission,
  type StaffRow,
} from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Search, UserPlus } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { api } from "../../lib/api";
import { Avatar, Block, Tag } from "@samarqand/ui";
import { Link } from "react-router-dom";
import { Button, SkeletonList } from "../ui";
import { PermissionPicker, permissionSummary } from "./PermissionPicker";
import { StaffInviteCard } from "./StaffInviteCard";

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

function StaffRowLink({ r }: { r: StaffRow }) {
  const teacher = r.role === "TEACHER";
  return (
    <li
      data-testid="staff"
      className="relative first:before:hidden before:absolute before:left-[66px] before:right-0 before:top-0 before:h-px before:bg-line before:content-['']"
    >
      <Link to={`/settings/staff/${r.id}`} className="tap flex min-h-row items-center gap-3 py-2.5 pl-4 pr-3">
        <Avatar id={r.id} name={r.name} />
        <span className="min-w-0 flex-1">
          <span className="block font-[550] leading-snug">{r.name}</span>
          <span className="block truncate text-sub text-hint" data-testid="staff-permissions">
            {teacher ? "Hamma boʻlimlar" : permissionSummary(r.permissions)}
          </span>
        </span>
        {teacher && <Tag tone="ok">Ustoz</Tag>}
        <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-hint" />
      </Link>
    </li>
  );
}

/** Yordamchilar (T-086): ro'yxat, har biri o'z kartasiga olib boradi; yangisini qo'shish shu yerda */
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
  const [adding, setAdding] = useState(false);
  const add = useMutation({
    mutationFn: (userId: string) => api.post("/admin/staff", { userId, permissions: perms }),
    ...opts,
  });
  return (
    <>
      <Block flush>
        {staff.isPending && <SkeletonList rows={2} />}
        <ul aria-label="Xodimlar">
          {staff.data?.map((r) => (
            <StaffRowLink key={r.id} r={r} />
          ))}
        </ul>
      </Block>
      {!adding ? (
        <div className="px-4 md:px-0">
          <Button onClick={() => setAdding(true)}>
            <UserPlus size={18} /> Yordamchi qoʻshish
          </Button>
        </div>
      ) : (
        <>
          <Block title="Qaysi boʻlimlar ochiq boʻladi" flush testId="staff-new">
            <PermissionPicker value={perms} onChange={setPerms} label="Qaysi boʻlimlar ochiq boʻladi" />
          </Block>
          <Block title="Havola yuboring yoki botdagi odamni tanlang">
            <div className="space-y-3">
              <StaffInviteCard permissions={perms} />
              <AddAssistant onAdd={(id) => add.mutate(id)} busy={add.isPending} />
            </div>
          </Block>
        </>
      )}
      {add.error && <p className="px-4 text-sm text-danger md:px-0">{add.error.message}</p>}
    </>
  );
}
