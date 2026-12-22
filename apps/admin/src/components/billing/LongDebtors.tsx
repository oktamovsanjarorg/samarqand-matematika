import { LONG_DEBT_DAYS, type DebtReviewRow } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { UserSearch } from "lucide-react";
import { api } from "../../lib/api";
import { loadSession } from "../../lib/session";
import { LinkRow } from "../today/LinkRow";

/** T-406 (BR-B14): uzoq qarzdorlar; kalit "payments" ostida, to'lov kiritilgach o'zi yangilanadi */
export function useDebtReview(enabled = true) {
  return useQuery({
    queryKey: ["payments", "review"],
    queryFn: () => api.get<DebtReviewRow[]>("/admin/payments/review"),
    enabled,
  });
}

/** Qarzdorlar tepasidagi kirish joyi: faqat ustozga va faqat ko'rib chiqiladigan o'quvchi bo'lsa */
export function LongDebtors() {
  const q = useDebtReview(loadSession()?.user.role === "TEACHER");
  if (!q.data?.length) return null;
  return (
    <ul className="bg-section md:rounded-block">
      <LinkRow
        to="/payments/review"
        testId="long-debtors"
        title={`${q.data.length} oʻquvchi ${LONG_DEBT_DAYS} kundan beri toʻlamagan`}
        sub="Koʻrib chiqish: oʻqiyaptimi yoki ketganmi"
        icon={<UserSearch size={20} aria-hidden="true" />}
      />
    </ul>
  );
}
