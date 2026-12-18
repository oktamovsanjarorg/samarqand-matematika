import { formatSum, type AdminPayment } from "@samarqand/shared";
import { Button, Chips, EmptyState, ErrorState, Note } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Phone, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";
import { StudentLink } from "../BackNav";
import { ReceiptImage } from "../ReceiptImage";
import { RejectForm } from "../ReviewParts";
import { SkeletonList } from "../ui";
import { RevokePayment } from "./RevokePayment";

function Actions({ p, onDone }: { p: AdminPayment; onDone: () => void }) {
  const [rejecting, setRejecting] = useState(false);
  const approve = useMutation({
    mutationFn: () => api.post(`/admin/payments/${p.id}/approve`),
    onSuccess: onDone,
  });
  return (
    <div className="space-y-2.5">
      <Note>
        Kartaga {formatSum(p.amountUzs)} soʻm tushganini tekshiring.{" "}
        {p.extendsTo && (
          <span data-testid="extends-to">
            Tasdiqlansa obuna <b>{formatDate(p.extendsTo).slice(0, 10)}</b> gacha
          </span>
        )}
      </Note>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={() => approve.mutate()} disabled={approve.isPending}>
          Tasdiqlash
        </Button>
        <Button variant="secondary" onClick={() => setRejecting((v) => !v)}>
          Rad etish
        </Button>
      </div>
      {rejecting && (
        <RejectForm
          url={`/admin/payments/${p.id}/reject`}
          placeholder="Sabab (oʻquvchiga yuboriladi)"
          onDone={onDone}
        />
      )}
      {approve.error && <p className="text-sub text-danger">{approve.error.message}</p>}
    </div>
  );
}

/** Holatga qarab: rad sababi, tekshirish tugmalari yoki (ustozga) bekor qilish */
function StatusFooter({ p, onDone }: { p: AdminPayment; onDone: () => void }) {
  if (p.status === "REJECTED")
    return p.reviewNote ? <p className="text-sub text-hint">Sabab: {p.reviewNote}</p> : null;
  if (p.status === "PENDING") return <Actions p={p} onDone={onDone} />;
  return <RevokePayment id={p.id} amountUzs={p.amountUzs} onDone={onDone} />;
}

/** Naqd to'lovda chek yo'q (BR-B09): kim qayd etgani ko'rinadi */
function CashMark({ by }: { by: string | null }) {
  return (
    <div className="flex h-40 w-32 shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-soft p-2 text-center">
      <Banknote size={28} className="text-success" aria-hidden="true" />
      <span className="font-semibold">Naqd</span>
      {by && <span className="text-cap text-hint">Qayd etdi: {by}</span>}
    </div>
  );
}

function Details({ p }: { p: AdminPayment }) {
  const s = p.student;
  return (
    <div className="min-w-0 flex-1 space-y-1">
      <StudentLink id={s.id} className="block break-words font-[650] text-link">
        {s.name}
      </StudentLink>
      <p className="text-title">{formatSum(p.amountUzs)} soʻm</p>
      <p className="text-sub text-hint">
        {p.planName} · {formatDate(p.createdAt)}
        {s.username ? ` · @${s.username}` : ""}
      </p>
      {s.phone && (
        <a href={`tel:${s.phone}`} className="flex w-fit items-center gap-1 text-sub font-semibold text-link">
          <Phone size={14} aria-hidden="true" /> {s.phone}
        </a>
      )}
      {p.submittedBy && <p className="text-sub">Chekni ota-onasi yubordi: {p.submittedBy}</p>}
      {p.payerNote && <p className="text-sub">Izoh: {p.payerNote}</p>}
      {p.activeUntil && <p className="text-sub text-success">Obuna: {formatDate(p.activeUntil)} gacha</p>}
    </div>
  );
}

function PaymentCard({ p, onDone }: { p: AdminPayment; onDone: () => void }) {
  return (
    <li className="space-y-3 bg-section px-4 py-3.5 md:rounded-block" data-testid="payment">
      <div className="flex gap-3.5">
        {p.method === "CASH" ? <CashMark by={p.recordedBy} /> : <ReceiptImage paymentId={p.id} />}
        <Details p={p} />
      </div>
      {p.duplicateOf && (
        <p
          className="flex items-start gap-1 text-sub font-semibold text-danger"
          data-testid="receipt-duplicate"
        >
          <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          Bu chek avval yuborilgan: {p.duplicateOf.student}, {formatDate(p.duplicateOf.createdAt)}
        </p>
      )}
      <StatusFooter p={p} onDone={onDone} />
    </li>
  );
}

export const usePayments = (status: AdminPayment["status"]) =>
  useQuery({
    queryKey: ["payments", status],
    queryFn: () => api.get<AdminPayment[]>(`/admin/payments?status=${status}`),
  });

function Cards({ status, empty }: { status: AdminPayment["status"]; empty: string }) {
  const qc = useQueryClient();
  const list = usePayments(status);
  const done = () => {
    for (const key of ["payments", "income", "students", "student", "payment-stats"])
      void qc.invalidateQueries({ queryKey: [key] });
  };
  if (list.isPending) return <SkeletonList rows={2} />;
  if (list.isError) return <ErrorState message={list.error.message} onRetry={() => list.refetch()} />;
  if (!list.data.length) return <p className="px-4 text-sub text-hint md:px-0">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2.5">
      {list.data.map((p) => (
        <PaymentCard key={p.id} p={p} onDone={done} />
      ))}
    </ul>
  );
}

const HISTORY = [
  { value: "APPROVED", label: "Tasdiqlangan" },
  { value: "REJECTED", label: "Rad etilgan" },
] as const;

/** Cheklar (BR-B01..B05, R-08 panel-11): tepada kutayotganlar, ostida avvalgilari */
export function ReceiptQueue() {
  const [history, setHistory] = useState<"APPROVED" | "REJECTED">("APPROVED");
  const pending = usePayments("PENDING");
  return (
    <>
      <div className="flex flex-col gap-2.5" data-testid="pending-receipts">
        <h2 className="px-4 text-block md:px-0">Kutmoqda</h2>
        {pending.data?.length === 0 ? (
          <EmptyState
            title="Tekshiriladigan chek yoʻq"
            hint="Oʻquvchi ilovada tarif tanlab chek yuborsa, shu yerga tushadi"
          />
        ) : (
          <Cards status="PENDING" empty="" />
        )}
      </div>
      <h2 className="px-4 pt-2 text-block md:px-0">Avvalgilari</h2>
      <Chips label="Avvalgi cheklar" options={[...HISTORY]} value={history} onChange={setHistory} />
      <Cards status={history} empty="Bu yerda hali chek yoʻq" />
    </>
  );
}
