import { paidUntilBody } from "@samarqand/shared";
import { Button, Field, Sheet } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../../lib/api";
import { tashkentToday } from "../../lib/groups";

function useSavePaidUntil(id: string, onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { date: string; reason: string }) => api.put(`/admin/students/${id}/paid-until`, v),
    onSuccess: () => {
      for (const key of ["student", "students", "groups", "payments", "payment-stats"])
        void qc.invalidateQueries({ queryKey: [key] });
      onDone();
    },
  });
}

function PaidUntilSheet(p: { id: string; until: string; onClose: () => void }) {
  const [date, setDate] = useState(tashkentToday(new Date(p.until)));
  const [reason, setReason] = useState("");
  const save = useSavePaidUntil(p.id, p.onClose);
  const ready = paidUntilBody.safeParse({ date, reason }).success;
  return (
    <Sheet
      open
      onClose={p.onClose}
      title="Toʻlangan sanani oʻzgartirish"
      testId="paid-until-sheet"
      footer={
        <Button wide disabled={!ready || save.isPending} onClick={() => save.mutate({ date, reason })}>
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
  );
}

/**
 * t1218: "sanadan sanagacha" guruhda to'langan sanani tahrirlash. Sabab majburiy, serverda auditga yoziladi.
 * Faqat ustoz va faqat shu to'lov turida ko'rsatiladi. Oyna Hero (oq matn, o'z qatlami) ichida emas, `body` da ochiladi
 */
export function PaidUntilEdit({ id, until }: { id: string; until: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Toʻlangan sanani oʻzgartirish"
        onClick={() => setOpen(true)}
        className="tap grid h-8 w-8 place-items-center rounded-full bg-white/15 text-white"
      >
        <Pencil size={16} aria-hidden="true" />
      </button>
      {open &&
        createPortal(<PaidUntilSheet id={id} until={until} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
