import { REMIND_GAP_HOURS, type DebtRemindResult, type PaymentStudentRow } from "@samarqand/shared";
import { Button, Sheet } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BellRing } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";

const resultText = (r: DebtRemindResult) =>
  [
    `${r.sent} ta oʻquvchi boʻyicha eslatma yetdi`,
    r.unreachable ? `${r.unreachable} tasiga yetmadi: qoʻngʻiroq qiling` : "",
    r.skipped ? `${r.skipped} tasi oʻtkazib yuborildi (yaqinda eslatilgan yoki cheki tekshirilmoqda)` : "",
  ]
    .filter(Boolean)
    .join(". ");

/** Ro'yxatda ko'rinib turgan qarzdorlarga bot eslatmasi (T-361): guruh tanlansa faqat o'sha guruh. Tasdiq bilan */
export function RemindDebtors({ rows }: { rows: PaymentStudentRow[] }) {
  const [asking, setAsking] = useState(false);
  const qc = useQueryClient();
  const ids = rows.filter((s) => !s.paidUntil && s.reachable).map((s) => s.id);
  const send = useMutation({
    mutationFn: () => api.post<DebtRemindResult>("/admin/payments/remind", { userIds: ids }),
    onSuccess: () => {
      setAsking(false);
      return qc.invalidateQueries({ queryKey: ["payments", "students"] });
    },
  });
  return (
    <div className="space-y-2 px-4 md:px-0" data-testid="remind">
      {ids.length > 0 && (
        <Button variant="secondary" wide icon={<BellRing size={18} />} onClick={() => setAsking(true)}>
          {ids.length} kishiga botdan eslatish
        </Button>
      )}
      <Sheet open={asking} onClose={() => setAsking(false)} title="Botdan eslatish">
        <p data-testid="remind-ask">
          {ids.length} ta oʻquvchiga va ularning ota-onasiga toʻlov haqida bot xabari boradi. Oxirgi{" "}
          {REMIND_GAP_HOURS} soatda eslatilganlarga qayta yuborilmaydi.
        </p>
        <Button wide onClick={() => send.mutate()} disabled={send.isPending}>
          {ids.length} kishiga yuborish
        </Button>
        {send.error && <p className="text-sub text-danger">{send.error.message}</p>}
      </Sheet>
      {send.data && !asking && (
        <p role="status" className="text-sub text-hint">
          {resultText(send.data)}
        </p>
      )}
    </div>
  );
}
