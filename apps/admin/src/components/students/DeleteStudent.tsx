import type { AdminStudentRow } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../lib/api";
import { Button } from "../ui";

/** O'quvchini o'chirish (T-201, BR-S08, faqat ustoz): oqibatlari tasdiqdan oldin aytiladi */
export function DeleteStudent({ s }: { s: AdminStudentRow }) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const del = useMutation({
    mutationFn: () => api.del(`/admin/students/${s.id}`),
    onSuccess: async () => {
      qc.removeQueries({ queryKey: ["student", s.id] });
      await qc.invalidateQueries({ queryKey: ["students"] });
      navigate("/students", { replace: true });
    },
  });
  if (!open)
    return (
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <Trash2 size={16} /> Oʻquvchini oʻchirish
      </Button>
    );
  return (
    <div
      className="w-full space-y-2 rounded-xl border border-danger/40 bg-danger/5 p-3"
      data-testid="delete-student"
    >
      <p className="text-sm">
        «{s.fullName ?? s.telegramName}» butunlay oʻchiriladi: test natijalari, toʻlov cheklari, obunasi,
        davomati va ota-ona ulanishlari ham oʻchadi. Offline test natijalari ismsiz saqlanadi. Buni qaytarib
        boʻlmaydi. Faqat ilovaga kirishini yopish kerak boʻlsa, bloklang.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" onClick={() => del.mutate()} busy={del.isPending}>
          Ha, oʻchirish
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Bekor qilish
        </Button>
      </div>
      {del.error && <p className="text-sm text-danger">{del.error.message}</p>}
    </div>
  );
}
