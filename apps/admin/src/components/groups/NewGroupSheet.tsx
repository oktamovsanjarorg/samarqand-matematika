import { groupInput } from "@samarqand/shared";
import { Button, Field, Sheet } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { buildSchedule } from "../../lib/group-schedule";
import { ScheduleFields, type ScheduleValue } from "./ScheduleFields";

const EMPTY: ScheduleValue = { days: [], time: "" };
const digits = (v: string) => v.replace(/[^\d\s]/g, "");

/**
 * R-07 (panel-03): "+" bosilganda pastdan oyna: nom, dars kunlari, vaqt va (ustozga) oylik narx.
 * Narx alohida so'rov bilan yoziladi (T-291, BR-B05: faqat ustoz)
 */
export function NewGroupSheet(p: { open: boolean; onClose: () => void; teacher: boolean }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [when, setWhen] = useState(EMPTY);
  const [price, setPrice] = useState("");
  const input = { name, schedule: buildSchedule(when.days, when.time) };
  const create = useMutation({
    mutationFn: async () => {
      const g = await api.post<{ id: string }>("/admin/groups", input);
      const priceUzs = Number(price.replace(/\s/g, ""));
      if (p.teacher && priceUzs) await api.put(`/admin/groups/${g.id}/price`, { priceUzs });
      return g;
    },
    onSuccess: () => {
      setName("");
      setWhen(EMPTY);
      setPrice("");
      void qc.invalidateQueries({ queryKey: ["groups"] });
      p.onClose();
    },
  });
  return (
    <Sheet
      open={p.open}
      onClose={p.onClose}
      title="Yangi guruh"
      testId="new-group"
      footer={
        <Button
          wide
          onClick={() => create.mutate()}
          disabled={!groupInput.safeParse(input).success || create.isPending}
        >
          Guruh ochish
        </Button>
      }
    >
      <Field
        label="Guruh nomi"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Masalan: 9-sinf, kechki"
      />
      <ScheduleFields value={when} onChange={setWhen} />
      {p.teacher && (
        <Field
          label="Oylik narx, soʻm"
          hint="Ixtiyoriy. Boʻsh qolsa tarif narxi"
          inputMode="numeric"
          value={price}
          onChange={(e) => setPrice(digits(e.target.value))}
        />
      )}
      {create.error && <p className="text-sub text-danger">{create.error.message}</p>}
    </Sheet>
  );
}
