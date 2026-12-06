import type { GroupPaidRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { Banknote } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { CashPaymentForm } from "../billing/CashPaymentForm";
import { Badge } from "../ui";

/** Guruh a'zolarining obunasi (T-216): faqat to'lov huquqi borga so'raladi */
export function useGroupPaid(groupId: string, enabled: boolean) {
  const q = useQuery({
    queryKey: ["groups", groupId, "payments"],
    queryFn: () => api.get<GroupPaidRow[]>(`/admin/groups/${groupId}/payments`),
    enabled,
  });
  return q.data ? new Map(q.data.map((r) => [r.userId, r.paidUntil])) : null;
}

/** A'zo qatorida obuna holati va naqd to'lovni shu yerning o'zida qayd etish (BR-B09) */
export function MemberPay(p: { id: string; name: string; paidUntil: string | null; price?: number | null }) {
  const { id, name, paidUntil } = p;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Badge tone={paidUntil ? "success" : "danger"}>
        {paidUntil ? `${formatDate(paidUntil).slice(0, 5)} gacha` : "Toʻlov qilinmagan"}
      </Badge>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`${name}: naqd toʻlov`}
        className="flex h-9 items-center gap-1 rounded-lg px-2 font-semibold text-link"
      >
        <Banknote size={16} /> Naqd
      </button>
      {open && (
        <div className="order-last basis-full rounded-xl border border-hint/15 p-3" data-testid="member-cash">
          <CashPaymentForm studentId={id} paidUntil={paidUntil} price={p.price} />
        </div>
      )}
    </>
  );
}
