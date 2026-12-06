import { formatSum, type AdminGroupDetail } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { Button } from "../ui";

const field = "min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm";

/**
 * T-291: guruh oylik narxi (ixtiyoriy, faqat ustoz). Shu guruh a'zosiga naqd to'lov yozilganda standart summa
 * shu bo'ladi; bo'sh bo'lsa tarif narxi. Summa har to'lovda qo'lda o'zgartiriladi
 */
export function GroupPrice({ g }: { g: AdminGroupDetail }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(g.priceUzs ? String(g.priceUzs) : "");
  const num = Number(value.replace(/\s/g, ""));
  const save = useMutation({
    mutationFn: () => api.put(`/admin/groups/${g.id}/price`, { priceUzs: value.trim() ? num : null }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["groups"] }),
  });
  return (
    <section className="card space-y-2" data-testid="group-price">
      <h2 className="font-bold">Oylik narx</h2>
      <p className="text-xs text-hint">
        Ixtiyoriy. Shu guruh oʻquvchisiga naqd toʻlov yozilganda summa shu boʻladi; boʻsh qolsa tarif narxi.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/[^\d\s]/g, ""))}
          inputMode="numeric"
          placeholder="Masalan: 300 000"
          aria-label="Guruh oylik narxi"
          className={`${field} max-w-48`}
        />
        <span className="text-sm text-hint">soʻm</span>
        <Button onClick={() => save.mutate()} busy={save.isPending}>
          Saqlash
        </Button>
        {save.isSuccess && (
          <span className="text-sm text-success">
            Saqlandi: {g.priceUzs ? `${formatSum(g.priceUzs)} soʻm` : "tarif narxi"}
          </span>
        )}
      </div>
      {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
    </section>
  );
}
