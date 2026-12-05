import type { AdminStudentRow, StudentPhonesInput } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Phone } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { Button } from "../ui";
import { field } from "./ManualFields";

function Call({ phone, note }: { phone: string; note?: string }) {
  return (
    <a href={`tel:${phone}`} className="flex items-center gap-1 font-semibold text-link">
      <Phone size={14} /> {phone} {note && <span className="font-normal text-hint">{note}</span>}
    </a>
  );
}

function Field(p: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <div className="space-y-1">
      <label className="block space-y-1 text-sm font-semibold">
        <span>{p.label}</span>
        <input
          value={p.value}
          onChange={(e) => p.onChange(e.target.value)}
          inputMode="tel"
          placeholder="90 123 45 67"
          className={`${field} font-normal`}
        />
      </label>
      {p.hint && <p className="text-xs text-hint">{p.hint}</p>}
    </div>
  );
}

function Form({ s, onClose }: { s: AdminStudentRow; onClose: () => void }) {
  const qc = useQueryClient();
  const [phone, setPhone] = useState(s.phone ?? "");
  const [p1, setP1] = useState(s.notedParentPhones[0] ?? "");
  const [p2, setP2] = useState(s.notedParentPhones[1] ?? "");
  const save = useMutation({
    mutationFn: (body: StudentPhonesInput) => api.put(`/admin/students/${s.id}/phones`, body),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["students"] }),
        qc.invalidateQueries({ queryKey: ["student", s.id] }),
      ]);
      onClose();
    },
  });
  return (
    <form
      className="w-full space-y-3 rounded-xl border border-hint/20 p-3"
      data-testid="phones-edit"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ phone: phone || null, parentPhones: [p1, p2] });
      }}
    >
      <Field label="Oʻquvchi telefoni" value={phone} onChange={setPhone} />
      <Field
        label="Ota-ona telefoni"
        value={p1}
        onChange={setP1}
        hint="Shu raqamli odam botga kirsa, ota-ona boʻlib darhol ulanadi"
      />
      <Field label="Ikkinchi ota-ona telefoni" value={p2} onChange={setP2} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" busy={save.isPending}>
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

/** T-280 (ustoz so'rovi 9): o'quvchi va ota-ona telefonlari: ko'rish (qo'ng'iroq), qo'shish, tahrirlash */
export function PhonesEdit({ s }: { s: AdminStudentRow }) {
  const [open, setOpen] = useState(false);
  if (open) return <Form s={s} onClose={() => setOpen(false)} />;
  const noted = s.notedParentPhones.filter((p) => !s.parentPhones.includes(p));
  return (
    <>
      {s.phone ? <Call phone={s.phone} /> : <span className="text-hint">Telefon yoʻq</span>}
      {s.parentPhones.map((p) => (
        <Call key={p} phone={p} note="ota-ona" />
      ))}
      {noted.map((p) => (
        <Call key={p} phone={p} note="ota-ona (botga kirmagan)" />
      ))}
      <Button variant="ghost" onClick={() => setOpen(true)} aria-label="Telefonlarni tahrirlash">
        <Pencil size={14} />{" "}
        {s.phone || s.parentPhones.length || noted.length ? "Tahrirlash" : "Telefon qoʻshish"}
      </Button>
    </>
  );
}
