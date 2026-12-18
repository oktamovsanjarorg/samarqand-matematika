import type { PaymentStudentFilter, PaymentStudentRow } from "@samarqand/shared";
import { EmptyState, ErrorState } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { SkeletonList } from "../ui";
import { PayList } from "./PayList";

const EMPTY: Record<PaymentStudentFilter, { title: string; hint: string }> = {
  all: { title: "Hech kim topilmadi", hint: "Ism yoki telefonni tekshiring. Faqat guruhdagilar chiqadi" },
  unpaid: { title: "Hamma toʻlagan", hint: "Muddati tugagan oʻquvchi shu yerda chiqadi" },
  expiring: { title: "Yaqinda tugaydigan yoʻq", hint: "Muddatiga bir hafta qolganlar shu yerda chiqadi" },
  paid: { title: "Toʻlagan oʻquvchi yoʻq", hint: "Naqd toʻlov kiritilsa shu yerda chiqadi" },
};

/** To'lov holati bo'yicha ro'yxat (T-220). Kalit "payments" ostida: to'lov kiritilgach o'zi yangilanadi */
export function usePaymentStudents(filter: PaymentStudentFilter, q = "") {
  return useQuery({
    queryKey: ["payments", "students", filter, q],
    queryFn: () =>
      api.get<PaymentStudentRow[]>(`/admin/payments/students?filter=${filter}&q=${encodeURIComponent(q)}`),
  });
}

export function PaymentStudents(p: { filter: PaymentStudentFilter; query: string; hidden?: boolean }) {
  const { filter, query } = p;
  const list = usePaymentStudents(filter, query);
  if (list.isPending) return <SkeletonList />;
  if (list.isError) return <ErrorState message={list.error.message} onRetry={() => list.refetch()} />;
  if (!list.data.length) return <EmptyState {...EMPTY[filter]} />;
  // Qidiruv natijasi faqat qarzdorlardan iborat bo'lsa ham eslatish va guruh tanlovi bor
  const debt = filter === "unpaid" || list.data.every((s) => !s.paidUntil);
  return <PayList rows={list.data} debt={debt} hidden={p.hidden} />;
}
