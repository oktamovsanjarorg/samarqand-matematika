import { cashPaymentBody, formatSum, type AdminPlan } from "@samarqand/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Banknote } from "lucide-react";
import { useState } from "react";
import { api } from "../../lib/api";
import { formatDate, uzText } from "../../lib/labels";
import { Button } from "../ui";

const field = "min-h-11 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm";
const DAY = 86_400_000;

/** Tasdiqlashdagi bilan bir xil hisob (BR-B03): faol obuna bo'lsa uning oxiridan */
const extendsTo = (paidUntil: string | null, days: number) => {
  const end = paidUntil ? new Date(paidUntil).getTime() : 0;
  return new Date(Math.max(end, Date.now()) + days * DAY).toISOString();
};

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="text-hint">{label}</span>
      {children}
    </label>
  );
}

function Fields(p: {
  plans: AdminPlan[];
  form: Form;
  set: (f: Partial<Form>) => void;
  price?: number | null;
}) {
  const { plans, form, set } = p;
  return (
    <div className="grid gap-2 sm:grid-cols-[1fr_10rem]">
      <Labeled label="Tarif">
        <select
          value={form.planId}
          onChange={(e) => {
            // T-291: guruh narxi bo'lsa tarif almashganda ham summa shu qoladi
            set({
              ...blank(
                plans.find((x) => x.id === e.target.value),
                p.price,
              ),
              note: form.note,
            });
          }}
          className={field}
        >
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {uzText(p.name)} · {formatSum(p.priceUzs)} soʻm · {p.durationDays} kun
            </option>
          ))}
        </select>
      </Labeled>
      <Labeled label="Olingan summa, soʻm">
        <input
          value={form.amount}
          onChange={(e) => set({ amount: e.target.value })}
          inputMode="numeric"
          className={field}
        />
      </Labeled>
      <div className="sm:col-span-2">
        <Labeled label="Izoh">
          <input
            value={form.note}
            onChange={(e) => set({ note: e.target.value })}
            maxLength={300}
            placeholder="Ixtiyoriy: kim berdi"
            className={field}
          />
        </Labeled>
      </div>
    </div>
  );
}

interface Form {
  planId: string;
  amount: string;
  note: string;
}

/** T-291: guruh narxi bo'lsa standart summa shu, aks holda tarif narxi */
const blank = (p?: AdminPlan, price?: number | null): Form => ({
  planId: p?.id ?? "",
  amount: price ? String(price) : p ? String(p.priceUzs) : "",
  note: "",
});
const toBody = (f: Form) => ({
  planId: f.planId,
  amountUzs: Number(f.amount.replace(/\s/g, "")),
  note: f.note || undefined,
});

function useSave(studentId: string, onDone: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ReturnType<typeof toBody>) =>
      api.post(`/admin/students/${studentId}/cash-payments`, body),
    onSuccess: () => {
      onDone();
      for (const key of ["student", "students", "groups", "payments", "income", "payment-stats"])
        void qc.invalidateQueries({ queryKey: [key] });
    },
  });
}

/** Naqd to'lov (BR-B09): xodim pulni olgach qayd etadi, obuna darhol ochiladi, o'quvchiga xabar boradi */
export function CashPaymentForm(props: {
  studentId: string;
  paidUntil: string | null;
  price?: number | null;
}) {
  const { studentId, paidUntil } = props;
  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api.get<AdminPlan[]>("/admin/plans") });
  const active = (plans.data ?? []).filter((p) => p.isActive);
  const [form, setForm] = useState<Form | null>(null);
  const save = useSave(studentId, () => setForm(null));
  const f = form ?? blank(active[0], props.price);
  const plan = active.find((p) => p.id === f.planId);
  const body = toBody(f);
  if (plans.isPending) return <div className="skeleton h-24" />;
  if (plans.error) return <p className="text-sm text-danger">{plans.error.message}</p>;
  if (!plan) return <p className="text-sm text-hint">Avval Sozlamalarda tarif qoʻshing.</p>;
  // Ikki marta bosilib ikki to'lov yozilmasin: keyingisi faqat "yana" tugmasi bilan
  if (save.isSuccess)
    return (
      <div className="space-y-2">
        <p className="text-sm font-semibold text-success">Qayd etildi, obuna ochildi.</p>
        <Button variant="secondary" onClick={() => save.reset()}>
          Yana naqd toʻlov qayd etish
        </Button>
      </div>
    );
  return (
    <div className="space-y-3">
      <Fields plans={active} form={f} set={(x) => setForm({ ...f, ...x })} price={props.price} />
      <div className="rounded-xl bg-success/10 p-3 text-sm" data-testid="cash-extends-to">
        <p>
          Obuna <b>{formatDate(extendsTo(paidUntil, plan.durationDays)).slice(0, 10)}</b> gacha boʻladi
        </p>
        <p className="text-xs text-hint">
          {paidUntil && new Date(paidUntil).getTime() > Date.now()
            ? `Hozirgi obuna (${formatDate(paidUntil).slice(0, 10)} gacha) ustiga +${plan.durationDays} kun`
            : `Bugundan boshlab ${plan.durationDays} kun`}
        </p>
      </div>
      <Button
        onClick={() => save.mutate(body)}
        busy={save.isPending}
        disabled={!cashPaymentBody.safeParse(body).success}
      >
        <Banknote size={16} /> {formatSum(body.amountUzs || 0)} soʻm naqd olindi
      </Button>
      {save.error && <p className="text-sm text-danger">{save.error.message}</p>}
    </div>
  );
}
