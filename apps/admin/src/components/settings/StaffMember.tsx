import type { StaffPermission, StaffRow } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, UserMinus } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { Badge, Button } from "../ui";
import { PermissionPicker, permissionSummary } from "./PermissionPicker";

/** Ikki bosqichli olib tashlash: tasdiq 4 soniyadan keyin bekor bo'ladi */
function RemoveButton({ name, onRemove, busy }: { name: string; onRemove: () => void; busy: boolean }) {
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => setConfirm(false), 4000);
    return () => clearTimeout(t);
  }, [confirm]);
  return confirm ? (
    <Button variant="danger" onClick={onRemove} busy={busy}>
      Olib tashlansinmi?
    </Button>
  ) : (
    <Button
      variant="secondary"
      onClick={() => setConfirm(true)}
      aria-label={`${name}: yordamchilikdan olish`}
    >
      <UserMinus size={16} /> Olish
    </Button>
  );
}

/** Yordamchi huquqlarini o'zgartirish (T-199): saqlangach darhol kuchga kiradi */
function EditPermissions({ r, onDone }: { r: StaffRow; onDone: () => void }) {
  const qc = useQueryClient();
  const [value, setValue] = useState<StaffPermission[]>(r.permissions);
  const save = useMutation({
    mutationFn: () => api.patch<StaffRow[]>(`/admin/staff/${r.id}`, { permissions: value }),
    onSuccess: (rows) => {
      qc.setQueryData(["staff"], rows);
      onDone();
    },
  });
  return (
    <div className="w-full space-y-2 border-t border-hint/15 pt-2">
      <PermissionPicker value={value} onChange={setValue} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => save.mutate()} busy={save.isPending}>
          Saqlash
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Bekor qilish
        </Button>
      </div>
      {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
    </div>
  );
}

export function StaffMember({ r, onRemove, busy }: { r: StaffRow; onRemove: () => void; busy: boolean }) {
  const [editing, setEditing] = useState(false);
  const teacher = r.role === "TEACHER";
  return (
    <li
      className="flex flex-wrap items-center gap-2 rounded-xl border border-hint/15 p-3"
      data-testid="staff"
    >
      <div className="min-w-40 flex-1">
        <p className="font-bold">{r.name}</p>
        <p className="text-sm text-hint">
          {r.username ? `@${r.username} · ` : ""}
          {r.lastSeenAt ? `oxirgi kirish ${formatDate(r.lastSeenAt)}` : "hali kirmagan"}
        </p>
        {!teacher && (
          <p className="text-sm" data-testid="staff-permissions">
            {permissionSummary(r.permissions)}
          </p>
        )}
      </div>
      {teacher ? (
        <Badge tone="brand">Ustoz</Badge>
      ) : (
        <>
          {!editing && (
            <Button variant="secondary" onClick={() => setEditing(true)} aria-label={`${r.name}: huquqlar`}>
              <ShieldCheck size={16} /> Huquqlar
            </Button>
          )}
          <RemoveButton name={r.name} onRemove={onRemove} busy={busy} />
        </>
      )}
      {editing && <EditPermissions r={r} onDone={() => setEditing(false)} />}
    </li>
  );
}
