import {
  formatSum,
  PAYMENT_STUDENT_FILTERS,
  type AdminPayment,
  type PaymentStudentFilter,
} from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote, Phone, Plus, TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { IncomeCard } from "../components/billing/IncomeCard";
import { PaymentStudents } from "../components/billing/PaymentStudents";
import { PaymentsSummary } from "../components/billing/PaymentsSummary";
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

/** Cheklar navbati (BR-B01..B05): kutilayotganlar, tasdiqlangan va rad etilganlar */
function ReceiptQueue() {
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
    void qc.invalidateQueries({ queryKey: ["payment-stats"] });
  };

  return (
    <div className="space-y-3">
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

type View = "students" | "receipts";

const asFilter = (s: string | null): PaymentStudentFilter =>
  PAYMENT_STUDENT_FILTERS.includes(s as PaymentStudentFilter) ? (s as PaymentStudentFilter) : "all";

function ViewTabs({ view, pending, onChange }: { view: View; pending: number; onChange: (v: View) => void }) {
  const tabs: [View, string][] = [
    ["students", "Oʻquvchilar"],
    ["receipts", pending ? `Cheklar (${pending})` : "Cheklar"],
  ];
  return (
    <div className="flex gap-1 rounded-xl bg-section p-1" role="tablist" aria-label="Boʻlim">
      {tabs.map(([v, label]) => (
        <button
          key={v}
          type="button"
          role="tab"
          aria-selected={view === v}
          onClick={() => onChange(v)}
          className={`min-h-10 flex-1 rounded-lg px-3 text-sm font-semibold ${view === v ? "bg-brand text-white" : "text-hint"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * To'lovlar (T-220): tepada statistika (ustozga), "To'lov kiritish", o'quvchilar ro'yxati qidiruv va
 * obuna filtri bilan (naqd to'lov shu yerda, BR-B09), alohida tabda cheklar navbati.
 * URL: ?filter=unpaid|expiring|paid, ?view=cheklar (botdagi va bosh sahifadagi havola).
 */
export function PaymentsPage() {
  const [params, setParams] = useSearchParams();
  const view: View = params.get("view") === "cheklar" ? "receipts" : "students";
  const filter = asFilter(params.get("filter"));
  const teacher = loadSession()?.user.role === "TEACHER";
  const searchRef = useRef<HTMLInputElement>(null);
  // ReceiptQueue bilan bir xil kalit: kesh bitta
  const pending = useQuery({
    queryKey: ["payments", "PENDING"],
    queryFn: () => api.get<AdminPayment[]>("/admin/payments?status=PENDING"),
  });
  const go = (next: { view?: View; filter?: PaymentStudentFilter }) =>
    setParams(
      next.view === "receipts"
        ? { view: "cheklar" }
        : next.filter && next.filter !== "all"
          ? { filter: next.filter }
          : {},
      { replace: true },
    );
  const enter = () => {
    go({ view: "students" });
    requestAnimationFrame(() => searchRef.current?.focus());
  };

  return (
    <div className="space-y-4">
      <PageTitle title="Toʻlovlar">
        <Button onClick={enter}>
          <Plus size={16} /> Toʻlov kiritish
        </Button>
      </PageTitle>
      {/* BR-B05: pul statistikasi faqat ustozga (server ham tekshiradi) */}
      {teacher && <PaymentsSummary />}
      <ViewTabs view={view} pending={pending.data?.length ?? 0} onChange={(v) => go({ view: v })} />
      {view === "students" ? (
        <PaymentStudents searchRef={searchRef} filter={filter} onFilter={(f) => go({ filter: f })} />
      ) : (
        <ReceiptQueue />
      )}
      {teacher && <IncomeCard />}
    </div>
  );
}
