import type { GroupPaidRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { Banknote } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { CashSheet } from "../billing/CashSheet";
import { Badge } from "../ui";

/** Guruh a'zolarining obunasi (T-216): faqat to'lov huquqi borga so'raladi */
export function useGroupPaid(groupId: string, enabled: boolean) {
  const q = useQuery({
    queryKey: ["groups", groupId, "payments"],
    queryFn: () => api.get<GroupPaidRow[]>(`/admin/groups/${groupId}/payments`),
    enabled,
  });
  return q.data ? new Map(q.data.map((r) => [r.userId, r])) : null;
}

const NO_ROW = { paidUntil: null, free: false, priceUzs: null };

function PaidBadge({ row }: { row: Omit<GroupPaidRow, "userId"> }) {
  if (row.paidUntil) return <Badge tone="success">{`${formatDate(row.paidUntil).slice(0, 5)} gacha`}</Badge>;
  return row.free ? <Badge>Bepul</Badge> : <Badge tone="danger">Toʻlov qilinmagan</Badge>;
}

/**
 * A'zo qatorida obuna holati va naqd to'lovni shu yerning o'zida qayd etish (BR-B09). T-398: bepul o'quvchi
 * qarzdor emas, naqd summa o'quvchining chegirmali narxi
 */
export function MemberPay(p: { id: string; name: string; row?: Omit<GroupPaidRow, "userId"> }) {
  const { id, name } = p;
  const row = p.row ?? NO_ROW;
  const paidUntil = row.paidUntil;
  const [open, setOpen] = useState(false);
  return (
    <>
      <PaidBadge row={row} />
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`${name}: naqd toʻlov`}
        className="flex h-9 items-center gap-1 rounded-lg px-2 font-semibold text-link"
      >
        <Banknote size={16} /> Naqd
      </button>
      <CashSheet
        student={open ? { id, name, paidUntil, price: row.priceUzs } : null}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
