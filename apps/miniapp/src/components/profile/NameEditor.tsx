import { fullName, type MyProfile } from "@samarqand/shared";
import { Button, Field, Sheet } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useBackHandler } from "../../hooks/useBackButton";
import { post } from "../../lib/api";

function CloseOnBack({ onBack }: { onBack: () => void }) {
  useBackHandler(onBack);
  return null;
}

/**
 * T-379 (BR-S01): o'quvchi ism-familiyasini o'zi tuzatadi (ona tili loyihasidagidek). Qabul qilingan bo'lsa
 * ustozga "oldingi → yangi" xabari boradi
 */
export function NameForm({ name, onDone }: { name: string; onDone: () => void }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(name);
  const save = useMutation({
    mutationFn: (v: string) => post<MyProfile>("/me/name", { fullName: v }),
    onSuccess: (p) => {
      qc.setQueryData(["profile"], p);
      onDone();
    },
  });
  const parsed = fullName.safeParse(value);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (parsed.success) save.mutate(parsed.data);
  };
  const error = value.trim() && !parsed.success ? parsed.error.issues[0]?.message : save.error?.message;
  return (
    <form className="space-y-3" onSubmit={submit} data-testid="name-edit">
      <Field
        label="Ism va familiya"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        maxLength={80}
        autoComplete="name"
        hint="Hujjatdagidek toʻliq yozing. Oʻzgarganini ustoz koʻradi."
        error={error}
      />
      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={onDone}>
          Bekor qilish
        </Button>
        <Button type="submit" className="flex-1" disabled={!parsed.success || save.isPending}>
          Saqlash
        </Button>
      </div>
    </form>
  );
}

export function NameSheet({ open, name, onClose }: { open: boolean; name: string; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Ismni oʻzgartirish">
      <CloseOnBack onBack={onClose} />
      <NameForm name={name} onDone={onClose} />
    </Sheet>
  );
}
