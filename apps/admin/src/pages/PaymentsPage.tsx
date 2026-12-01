import { formatSum, type AdminPayment } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Phone, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { IncomeCard } from "../components/billing/IncomeCard";
import { ReceiptImage } from "../components/ReceiptImage";
import { RejectForm, StatusTabs, type Status } from "../components/ReviewParts";
import { Button, EmptyState, ErrorState, PageTitle, SkeletonList } from "../components/ui";
import { api } from "../lib/api";
import { formatDate } from "../lib/labels";
import { loadSession } from "../lib/session";
import { StudentLink } from "../components/BackNav";

/** Tasdiqlangan to'lovni bekor qilish (T-208, BR-B08): faqat ustoz, sabab bilan */
function Revoke({ p, onDone }: { p: AdminPayment; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  if (!open)
    return (
      <Button variant="ghost" onClick={() => setOpen(true)}>
        Toʻlovni bekor qilish
      </Button>
    );
  return (
    <div
      className="space-y-2 rounded-xl border border-danger/40 bg-danger/5 p-3"
      data-testid="revoke-payment"
    >
      <p className="text-sm">
        {formatSum(p.amountUzs)} soʻm tushumdan chiqadi, obuna shu toʻlov kunlariga qisqaradi (keyingi
        toʻlovlari surilib, kunlari saqlanadi). Sabab oʻquvchiga boradi.
      </p>
      <RejectForm
        url={`/admin/payments/${p.id}/revoke`}
        placeholder="Sabab (oʻquvchiga yuboriladi)"
        confirmLabel="Bekor qilishni tasdiqlash"
        onDone={onDone}
      />
      <Button variant="ghost" onClick={() => setOpen(false)}>
        Yopish
      </Button>
    </div>
  );
}

function Actions({ p, onDone }: { p: AdminPayment; onDone: () => void }) {
  const [rejecting, setRejecting] = useState(false);
  const approve = useMutation({
    mutationFn: () => api.post(`/admin/payments/${p.id}/approve`),
    onSuccess: onDone,
  });
  return (
    <div className="space-y-2">
      <p className="text-xs text-hint">Kartaga {formatSum(p.amountUzs)} soʻm tushganini tekshiring.</p>
      {p.extendsTo && (
        <p className="text-sm" data-testid="extends-to">
          Tasdiqlansa obuna <b>{formatDate(p.extendsTo).slice(0, 10)}</b> gacha
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => approve.mutate()} busy={approve.isPending}>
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
      {approve.error && <p className="text-sm text-danger">{approve.error.message}</p>}
    </div>
  );
}

/** Holatga qarab: rad sababi, tekshirish tugmalari yoki (ustozga) bekor qilish */
function StatusFooter({ p, onDone }: { p: AdminPayment; onDone: () => void }) {
  if (p.status === "REJECTED")
    return p.reviewNote ? <p className="text-sm text-hint">Sabab: {p.reviewNote}</p> : null;
  if (p.status === "PENDING") return <Actions p={p} onDone={onDone} />;
  return loadSession()?.user.role === "TEACHER" ? <Revoke p={p} onDone={onDone} /> : null;
}

/** Naqd to'lovda chek yo'q (BR-B09): kim qayd etgani ko'rinadi */
function CashMark({ by }: { by: string | null }) {
  return (
    <div className="flex shrink-0 items-center gap-2 rounded-xl bg-section p-3 text-sm sm:w-40 sm:flex-col sm:justify-center">
      <Banknote size={28} className="text-success" />
      <span className="font-semibold">Naqd</span>
      {by && <span className="text-xs text-hint">Qayd etdi: {by}</span>}
    </div>
  );
}

function PaymentCard({ p, onDone }: { p: AdminPayment; onDone: () => void }) {
  const s = p.student;
  return (
    <li className="card flex flex-col gap-3 sm:flex-row" data-testid="payment">
      {p.method === "CASH" ? <CashMark by={p.recordedBy} /> : <ReceiptImage paymentId={p.id} />}
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <p>
            <StudentLink id={s.id} className="font-bold text-link hover:underline">
              {s.name}
            </StudentLink>
          </p>
          <p className="text-xs text-hint">
            {s.username ? `@${s.username} · ` : ""}
            {formatDate(p.createdAt)}
          </p>
        </div>
        {s.phone && (
          <a
            href={`tel:${s.phone}`}
            className="flex w-fit items-center gap-1 text-sm font-semibold text-link"
          >
            <Phone size={14} /> {s.phone}
          </a>
        )}
        <p className="text-sm">
          <b>{p.planName}</b> · {formatSum(p.amountUzs)} soʻm
        </p>
        {p.submittedBy && <p className="text-sm">Chekni ota-onasi yubordi: {p.submittedBy}</p>}
        {p.duplicateOf && (
          <p
            className="flex items-start gap-1 text-sm font-semibold text-danger"
            data-testid="receipt-duplicate"
          >
            <TriangleAlert size={16} className="mt-0.5 shrink-0" />
            Bu chek avval yuborilgan: {p.duplicateOf.student}, {formatDate(p.duplicateOf.createdAt)}
          </p>
        )}
        {p.payerNote && <p className="text-sm text-hint">Izoh: {p.payerNote}</p>}
        {p.activeUntil && <p className="text-sm text-success">Obuna: {formatDate(p.activeUntil)} gacha</p>}
        <StatusFooter p={p} onDone={onDone} />
      </div>
    </li>
  );
}

export function PaymentsPage() {
  const [status, setStatus] = useState<Status>("PENDING");
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ["payments", status],
    queryFn: () => api.get<AdminPayment[]>(`/admin/payments?status=${status}`),
  });
  const done = () => {
    void qc.invalidateQueries({ queryKey: ["payments"] });
    void qc.invalidateQueries({ queryKey: ["income"] });
    void qc.invalidateQueries({ queryKey: ["students"] });
    void qc.invalidateQueries({ queryKey: ["student"] });
  };

  return (
    <div className="space-y-4">
      <PageTitle title="Toʻlovlar" />
      <p className="text-sm text-hint">Naqd toʻlov oʻquvchi kartasidagi «Toʻlov» tabida qayd etiladi.</p>
      {/* BR-B05: tushum faqat ustozga (server ham tekshiradi) */}
      {loadSession()?.user.role === "TEACHER" && <IncomeCard />}
      <StatusTabs value={status} onChange={setStatus} />
      {list.isPending && <SkeletonList />}
      {list.isError && <ErrorState message={list.error.message} onRetry={() => list.refetch()} />}
      {list.data?.length === 0 && (
        <EmptyState title="Chek yoʻq" hint="Oʻquvchi ilovada tarif tanlab chek yuborsa, shu yerga tushadi" />
      )}
      <ul className="space-y-2">
        {list.data?.map((p) => (
          <PaymentCard key={p.id} p={p} onDone={done} />
        ))}
      </ul>
    </div>
  );
}
