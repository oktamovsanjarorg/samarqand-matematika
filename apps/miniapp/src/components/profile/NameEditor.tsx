import { fullName, type MyProfile } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useState, type FormEvent } from "react";
import { post } from "../../lib/api";

const input =
  "h-12 w-full rounded-xl border border-hint/25 bg-section px-3 text-base outline-none focus:border-brand";

/**
 * T-379 (BR-S01): o'quvchi ism-familiyasini o'zi tuzatadi (ona tili loyihasidagidek). Qabul qilingan bo'lsa
 * ustozga "oldingi → yangi" xabari boradi
 */
export function NameEditor({ name }: { name: string }) {
  const qc = useQueryClient();
  const [value, setValue] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (v: string) => post<MyProfile>("/me/name", { fullName: v }),
    onSuccess: (p) => {
      qc.setQueryData(["profile"], p);
      setValue(null);
    },
  });
  if (value === null)
    return (
      <button
        type="button"
        onClick={() => setValue(name)}
        className="tap flex min-h-11 items-center gap-1.5 text-sm font-semibold text-link"
      >
        <Pencil size={15} aria-hidden="true" /> Ismni oʻzgartirish
      </button>
    );
  const parsed = fullName.safeParse(value);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (parsed.success) save.mutate(parsed.data);
  };
  return (
    <form className="card space-y-2" onSubmit={submit} data-testid="name-edit">
      <label className="block space-y-1">
        <span className="text-sm font-semibold">Ism va familiya</span>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={80}
          autoComplete="name"
          className={input}
        />
      </label>
      <p className="text-xs text-hint">Hujjatdagidek toʻliq yozing. Oʻzgarganini ustoz koʻradi.</p>
      {value.trim() && !parsed.success && (
        <p className="text-sm text-danger">{parsed.error.issues[0]?.message}</p>
      )}
      {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setValue(null)}
          className="tap h-11 flex-1 rounded-xl bg-hint/10 font-semibold"
        >
          Bekor qilish
        </button>
        <button
          disabled={!parsed.success || save.isPending}
          className="tap h-11 flex-1 rounded-xl bg-brand font-bold text-white disabled:opacity-50"
        >
          Saqlash
        </button>
      </div>
    </form>
  );
}
