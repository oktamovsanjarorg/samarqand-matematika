import { paidUntilBody } from "@samarqand/shared";
import { Button, Field, Sheet } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { tashkentToday } from "../../lib/groups";

/**
 * t1218: "sanadan sanagacha" guruhda to'langan sanani tahrirlash. Sabab majburiy, serverda auditga yoziladi.
 * Faqat ustoz va faqat shu to'lov turida ko'rsatiladi (kalendar va umumiy sanali guruhda muddat guruhdan keladi)
 */
export function PaidUntilEdit({ id, until }: { id: string; until: string }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(tashkentToday(new Date(until)));
  const [reason, setReason] = useState("");
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: () => api.put(`/admin/students/${id}/paid-until`, { date, reason }),
    onSuccess: async () => {
      for (const key of ["student", "students", "groups", "payments", "payment-stats"])
        void qc.invalidateQueries({ queryKey: [key] });
      setOpen(false);
      setReason("");
    },
  });
  const ready = paidUntilBody.safeParse({ date, reason }).success;
  return (
    <>
      <button
        type="button"
        aria-label="Toʻlangan sanani oʻzgartirish"
        onClick={() => {
          save.reset();
          setOpen(true);
        }}
        className="tap grid h-8 w-8 place-items-center rounded-full bg-white/15 text-white"
      >
        <Pencil size={16} aria-hidden="true" />
      </button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Toʻlangan sanani oʻzgartirish"
        testId="paid-until-sheet"
        footer={
          <Button wide disabled={!ready || save.isPending} onClick={() => save.mutate()}>
            Saqlash
          </Button>
        }
      >
        <div className="space-y-3">
          <Field
            label="Qaysi sanagacha toʻlangan"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <Field
            label="Sabab"
            hint="Masalan: ikki hafta taʼtil, xato kiritilgan. Auditga yoziladi"
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          {save.error && <p className="text-sub text-danger">{save.error.message}</p>}
        </div>
      </Sheet>
    </>
  );
}
