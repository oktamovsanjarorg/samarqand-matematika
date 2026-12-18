import type { AdminStudentRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { UserMinus } from "lucide-react";
import { api } from "../../lib/api";
import { LinkRow } from "../today/LinkRow";

/** Guruhga qo'shilmaganlar (BR-S13): "guruh" emas, alohida navbat. URL'da eski `group=none` qoladi */
export const UNGROUPED = "none";
export const UNGROUPED_LABEL = "Guruhga qoʻshilmaganlar";

/**
 * Qabul qilingan, lekin faol guruhda bo'lmagan o'quvchilar: o'quvchilar soni, to'lov va e'lonlarga kirmaydi.
 * Ro'yxat tepasida bitta qator; tanlanganda yoki hech kim bo'lmasa chiqmaydi
 */
export function Ungrouped({ hidden, to }: { hidden: boolean; to: string }) {
  const q = useQuery({
    queryKey: ["students", "all", "", UNGROUPED],
    queryFn: () => api.get<AdminStudentRow[]>(`/admin/students?filter=all&q=&group=${UNGROUPED}`),
    enabled: !hidden,
  });
  const n = (q.data ?? []).filter((r) => r.role === "STUDENT").length;
  if (hidden || !n) return null;
  return (
    <ul className="bg-section md:rounded-block">
      <LinkRow
        to={to}
        testId="ungrouped"
        title={`${n} ta oʻquvchi guruhga qoʻshilmagan`}
        sub="Oʻquvchilar soni, toʻlov va eʼlonlarga kirmaydi"
        icon={<UserMinus size={20} aria-hidden="true" />}
      />
    </ul>
  );
}
