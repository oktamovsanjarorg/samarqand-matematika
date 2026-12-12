import { fullName, type AdminStudentRow } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { Button } from "../ui";
import { field } from "./ManualFields";

/** T-379 (BR-S01): ustoz yoki yordamchi o'quvchi ism-familiyasini tuzatadi; o'quvchi ham Profilda o'zi tuzata oladi */
export function NameEdit({ s }: { s: AdminStudentRow }) {
  const [open, setOpen] = useState(false);
  if (open) return <NameForm s={s} onClose={() => setOpen(false)} />;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <span className="font-semibold">{s.fullName ?? "Ism yozilmagan"}</span>
      <Button variant="ghost" onClick={() => setOpen(true)} aria-label="Ism-familiyani tahrirlash">
        <Pencil size={14} /> Tahrirlash
      </Button>
    </div>
  );
}

/** T-381: kartaning tepasidan ham ochiladi (ism yonidagi qalam) */
export function NameForm({ s, onClose }: { s: AdminStudentRow; onClose: () => void }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(s.fullName ?? "");
  const save = useMutation({
    mutationFn: (v: string) => api.patch(`/admin/students/${s.id}`, { fullName: v }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["students"] }),
        qc.invalidateQueries({ queryKey: ["student", s.id] }),
      ]);
      onClose();
    },
  });
  const parsed = fullName.safeParse(value);
  return (
    <form
      className="relative w-full space-y-3 rounded-xl border border-hint/20 bg-section p-3"
      data-testid="name-edit"
      onSubmit={(e) => {
        e.preventDefault();
        if (parsed.success) save.mutate(parsed.data);
      }}
    >
      <label className="block space-y-1 text-sm font-semibold">
        <span>Ism va familiya</span>
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={80}
          className={`${field} font-normal`}
        />
      </label>
      {value.trim() && !parsed.success && (
        <p className="text-sm text-danger">{parsed.error.issues[0]?.message}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" busy={save.isPending} disabled={!parsed.success}>
          Saqlash
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Bekor qilish
        </Button>
      </div>
      {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
    </form>
  );
}
