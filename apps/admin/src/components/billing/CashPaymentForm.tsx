import { cashPaymentBody, formatSum, type AdminPlan, type CashQuote } from "@samarqand/shared";
import { Button, Chips, Field } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "../../lib/api";
import { formatDate, uzText } from "../../lib/labels";
import { newRequestId } from "../../lib/request-id";

function Fields(p: { plans: AdminPlan[]; form: Form; set: (f: Partial<Form>) => void }) {
  const { plans, form, set } = p;
  return (
    <>
      <Field
        label="Olingan summa, soʻm"
        value={form.amount ?? ""}
        onChange={(e) => set({ amount: e.target.value })}
        inputMode="numeric"
      />
      <div>
        <p className="mb-1.5 text-sub font-semibold">Muddat</p>
        <Chips
          inBlock
          label="Tarif"
          options={plans.map((x) => ({ value: x.id, label: `${uzText(x.name)} · ${x.durationDays} kun` }))}
          value={form.planId}
          // Summa yangi tarif bo'yicha qayta hisoblanadi
          onChange={(planId) => set({ planId, amount: null })}
        />
      </div>
      <Field
        label="Izoh"
        value={form.note}
        onChange={(e) => set({ note: e.target.value })}
        maxLength={300}
        placeholder="Ixtiyoriy: kim berdi"
      />
    </>
  );
}

interface Form {
  planId: string;
  /** null: xodim o'zgartirmagan, serverdagi hisob turadi */
  amount: string | null;
  note: string;
}

const toBody = (f: Form) => ({
  planId: f.planId,
  amountUzs: Number((f.amount ?? "").replace(/\s/g, "")),
  note: f.note || undefined,
});

function useSave(studentId: string, onDone: () => void) {
  const qc = useQueryClient();
  // T-420: javob kelmay qayta bosilsa server shu kalit bo'yicha birinchi to'lovni qaytaradi
  const [requestId, setRequestId] = useState(newRequestId);
  const refresh = () => {
    for (const key of ["student", "students", "groups", "payments", "income", "payment-stats", "cash-quote"])
      void qc.invalidateQueries({ queryKey: [key] });
  };
  return useMutation({
    mutationFn: (body: ReturnType<typeof toBody>) =>
      api.post(`/admin/students/${studentId}/cash-payments`, { ...body, requestId }),
    onSuccess: () => {
      onDone();
      setRequestId(newRequestId());
      refresh();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409) refresh();
    },
  });
}

/** Qachongacha ochiladi va summa qayerdan chiqqani (BR-B13): hisob serverda, to'lov yozilganda ham shu */
function QuoteNote({ q, plan, paidUntil }: { q: CashQuote; plan: AdminPlan; paidUntil: string | null }) {
  const running = paidUntil && new Date(paidUntil).getTime() > Date.now();
  const why = () => {
    if (q.partialDays !== null)
      return `${q.partialDays} kun uchun ${formatSum(q.amountUzs)} soʻm (toʻliq oy ${formatSum(q.fullUzs)}). Keyingi toʻlov toʻliq.`;
    if (q.mode !== "ROLLING") return "Guruhning toʻlov sanasi boʻyicha";
    return running
      ? `Hozirgi obuna (${formatDate(paidUntil).slice(0, 10)} gacha) ustiga +${plan.durationDays} kun`
      : `Bugundan boshlab ${plan.durationDays} kun`;
  };
  return (
    <div className="rounded-ctl bg-soft px-3 py-2.5 text-sub" data-testid="cash-extends-to">
      <p>
        Obuna <b>{formatDate(q.endsAt).slice(0, 10)}</b> gacha boʻladi. Oʻquvchi va ota-onasiga xabar boradi.
      </p>
      <p className="text-hint">{why()}</p>
    </div>
  );
}

/** Hozir to'lasa qancha va qachongacha; eski muddat ko'rinib qolmasin: oyna har ochilganda yangidan so'raladi */
const useQuote = (studentId: string, planId: string) =>
  useQuery({
    queryKey: ["cash-quote", studentId, planId],
    queryFn: () => api.get<CashQuote>(`/admin/students/${studentId}/cash-quote?planId=${planId}`),
    staleTime: 0,
    gcTime: 0,
  });

interface Props {
  studentId: string;
  paidUntil: string | null;
}

/** Tarif, summa va izoh; `plans` bo'sh emas */
function PayForm({ studentId, paidUntil, plans, first }: Props & { plans: AdminPlan[]; first: AdminPlan }) {
  const [form, setForm] = useState<Form>({ planId: first.id, amount: null, note: "" });
  const save = useSave(studentId, () => setForm({ planId: first.id, amount: null, note: "" }));
  const plan = plans.find((p) => p.id === form.planId) ?? first;
  const quote = useQuote(studentId, plan.id);
  const f = { ...form, amount: form.amount ?? (quote.data ? String(quote.data.amountUzs) : null) };
  const body = toBody(f);
  // Ikki marta bosilib ikki to'lov yozilmasin: keyingisi faqat "yana" tugmasi bilan
  if (save.isSuccess)
    return (
      <div className="space-y-2">
        <p className="font-semibold text-success">Qayd etildi, obuna ochildi.</p>
        <Button variant="secondary" wide onClick={() => save.reset()}>
          Yana naqd toʻlov qayd etish
        </Button>
      </div>
    );
  const error = save.error ?? quote.error;
  return (
    <div className="space-y-3.5">
      <Fields plans={plans} form={f} set={(x) => setForm({ ...form, ...x })} />
      {quote.data && <QuoteNote q={quote.data} plan={plan} paidUntil={paidUntil} />}
      {quote.isPending && <div className="skeleton h-14" />}
      <Button
        wide
        onClick={() => save.mutate(body)}
        disabled={save.isPending || !quote.data || !cashPaymentBody.safeParse(body).success}
      >
        Qabul qildim, {formatSum(body.amountUzs || 0)} soʻm
      </Button>
      {error && <p className="text-sub text-danger">{error.message}</p>}
    </div>
  );
}

/** Naqd to'lov (BR-B09): xodim pulni olgach qayd etadi, obuna darhol ochiladi, o'quvchiga xabar boradi */
export function CashPaymentForm(props: Props) {
  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api.get<AdminPlan[]>("/admin/plans") });
  const active = (plans.data ?? []).filter((p) => p.isActive);
  if (plans.isPending) return <div className="skeleton h-24" />;
  if (plans.error) return <p className="text-sub text-danger">{plans.error.message}</p>;
  if (!active[0]) return <p className="text-sub text-hint">Avval Sozlamalarda tarif qoʻshing.</p>;
  return <PayForm {...props} plans={active} first={active[0]} />;
}
