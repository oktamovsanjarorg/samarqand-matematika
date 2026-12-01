import { useMutation } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { Button } from "./ui";

interface Props {
  /** Tugma matni, masalan "Guruhni oʻchirish" */
  label: string;
  /** Tasdiqdan oldin aytiladigan oqibatlar */
  warning: ReactNode;
  /** DELETE yo'li (API) */
  path: string;
  onDone: () => Promise<unknown>;
  testId: string;
  /** false: amal qaytariladigan (masalan ota-onani ajratish), "qaytarib bo'lmaydi" yozilmaydi */
  final?: boolean;
  /** Tasdiq tugmasi matni */
  confirmLabel?: string;
}

/** O'chirish: avval oqibatlar aytiladi, keyin "Ha, oʻchirish" (T-188, T-201, T-206) */
export function ConfirmDelete(p: Props) {
  const { label, warning, path, onDone, testId, final = true, confirmLabel = "Ha, oʻchirish" } = p;
  const [open, setOpen] = useState(false);
  const del = useMutation({ mutationFn: () => api.del(path), onSuccess: onDone });
  if (!open)
    return (
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <Trash2 size={16} /> {label}
      </Button>
    );
  return (
    <div className="w-full space-y-2 rounded-xl border border-danger/40 bg-danger/5 p-3" data-testid={testId}>
      <p className="text-sm">
        {warning}
        {final && " Buni qaytarib boʻlmaydi."}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" onClick={() => del.mutate()} busy={del.isPending}>
          {confirmLabel}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            del.reset();
            setOpen(false);
          }}
        >
          Bekor qilish
        </Button>
      </div>
      {del.error && <p className="text-sm text-danger">{del.error.message}</p>}
    </div>
  );
}
