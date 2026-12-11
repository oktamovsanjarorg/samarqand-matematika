import { REMIND_GAP_HOURS, type DebtRemindResult, type PaymentStudentRow } from "@samarqand/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BellRing } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { Button } from "../ui";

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
    <div className="space-y-2" data-testid="remind">
      {!asking && ids.length > 0 && (
        <Button variant="secondary" onClick={() => setAsking(true)}>
          <BellRing size={16} aria-hidden="true" /> Botdan eslatish ({ids.length})
        </Button>
      )}
      {asking && (
        <div className="card space-y-2">
          <p className="text-sm">
            {ids.length} ta oʻquvchiga va ularning ota-onasiga toʻlov haqida bot xabari boradi. Oxirgi{" "}
            {REMIND_GAP_HOURS} soatda eslatilganlarga qayta yuborilmaydi.
          </p>
          <div className="flex gap-2">
            <Button onClick={() => send.mutate()} busy={send.isPending}>
              Ha, yuborish
            </Button>
            <Button variant="ghost" onClick={() => setAsking(false)}>
              Bekor qilish
            </Button>
          </div>
        </div>
      )}
      {send.error && <p className="text-sm text-danger">{send.error.message}</p>}
      {send.data && !asking && (
        <p role="status" className="text-sm text-hint">
          {resultText(send.data)}
        </p>
      )}
    </div>
  );
}
