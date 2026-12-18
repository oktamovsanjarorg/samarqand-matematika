import type { StaffPermission, StaffRow } from "@samarqand/shared";
import { Block, Button, Note } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UserMinus } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { PermissionPicker } from "../settings/PermissionPicker";

const same = (a: StaffPermission[], b: StaffPermission[]) =>
  a.length === b.length && a.every((p) => b.includes(p));

function SavePermissions({ r }: { r: StaffRow }) {
  const qc = useQueryClient();
  const [value, setValue] = useState<StaffPermission[]>(r.permissions);
  const save = useMutation({
    mutationFn: () => api.patch<StaffRow[]>(`/admin/staff/${r.id}`, { permissions: value }),
    onSuccess: (rows) => {
      qc.setQueryData(["staff"], rows);
      return qc.invalidateQueries({ queryKey: ["staff-card", r.id] });
    },
  });
  const dirty = !same(value, r.permissions);
  return (
    <>
      <Block flush>
        <PermissionPicker value={value} onChange={setValue} />
      </Block>
      <div className="flex flex-wrap items-center gap-2 px-4 md:px-0">
        <Button onClick={() => save.mutate()} disabled={!dirty || save.isPending}>
          Saqlash
        </Button>
        {dirty && (
          <Button variant="secondary" onClick={() => setValue(r.permissions)}>
            Bekor qilish
          </Button>
        )}
        {save.isSuccess && !dirty && (
          <span className="text-sub text-hint">Saqlandi, darhol kuchga kirdi</span>
        )}
      </div>
      {save.error && <p className="px-4 text-sub text-danger md:px-0">{save.error.message}</p>}
    </>
  );
}

/** Ikki bosqichli olib tashlash: tasdiq 4 soniyadan keyin bekor bo'ladi */
function Remove({ r, onDone }: { r: StaffRow; onDone: () => void }) {
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (!confirm) return;
    const t = setTimeout(() => setConfirm(false), 4000);
    return () => clearTimeout(t);
  }, [confirm]);
  const remove = useMutation({
    mutationFn: () => api.del(`/admin/staff/${r.id}`),
    onSuccess: async () => {
      await Promise.all(
        ["staff", "students", "salaries"].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      );
      onDone();
    },
  });
  return (
    <div className="space-y-2 px-4 md:px-0">
      <Button
        variant={confirm ? "danger" : "secondary"}
        icon={<UserMinus size={18} aria-hidden="true" />}
        onClick={() => (confirm ? remove.mutate() : setConfirm(true))}
        disabled={remove.isPending}
        aria-label={confirm ? undefined : `${r.name}: yordamchilikdan olish`}
      >
        {confirm ? "Olib tashlansinmi?" : "Yordamchilikdan olish"}
      </Button>
      {remove.error && <p className="text-sub text-danger">{remove.error.message}</p>}
    </div>
  );
}

/** "Ruxsatlar": qaysi bo'limlarni ko'radi va qila oladi; saqlangach darhol kuchga kiradi (T-199) */
export function StaffAccess({ r, onRemoved }: { r: StaffRow; onRemoved: () => void }) {
  if (r.role === "TEACHER") return <Note>Ustozda hamma boʻlim ochiq. Uni oʻzgartirib boʻlmaydi.</Note>;
  return (
    <>
      <SavePermissions key={r.permissions.join()} r={r} />
      <p className="px-4 text-sub text-hint md:px-0">
        Bosh sahifa, statistika va AI yordamchi hammada ochiq. Tariflar, karta, tushum va yordamchilar faqat
        ustozda.
      </p>
      <Remove r={r} onDone={onRemoved} />
    </>
  );
}
