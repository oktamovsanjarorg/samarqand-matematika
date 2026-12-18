import { Avatar, IconButton } from "@samarqand/ui";
import { Pencil } from "lucide-react";
import { useCallback, useState } from "react";
import { NameSheet } from "./NameEditor";

interface Props {
  id: string;
  name: string;
  sub?: string;
  /** Ismni o'zgartirsa bo'ladigan ism (qabul qilingan yoki ro'yxatdan o'tgan) */
  editable?: string;
}

/** Profil boshi: bosh harflar, ism, guruh va ism tahriri */
export function ProfileHead({ id, name, sub, editable }: Props) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <header className="flex items-center gap-3 px-4 pt-3.5 md:px-0">
      <Avatar id={id} name={name} large />
      <div className="min-w-0 flex-1">
        <h1 className="break-words text-title">{name}</h1>
        {sub && <p className="text-sub text-hint">{sub}</p>}
      </div>
      {editable && (
        <>
          <IconButton
            label="Ismni oʻzgartirish"
            icon={<Pencil size={20} aria-hidden />}
            onClick={() => setOpen(true)}
          />
          <NameSheet open={open} name={editable} onClose={close} />
        </>
      )}
    </header>
  );
}
