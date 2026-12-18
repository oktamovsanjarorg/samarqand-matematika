import { cashPaymentBody, formatSum, type AdminPlan } from "@samarqand/shared";
import { Button, Chips, Field } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { formatDate, uzText } from "../../lib/labels";

const DAY = 86_400_000;

/** Tasdiqlashdagi bilan bir xil hisob (BR-B03): faol obuna bo'lsa uning oxiridan */
const extendsTo = (paidUntil: string | null, days: number) => {
  const end = paidUntil ? new Date(paidUntil).getTime() : 0;
  return new Date(Math.max(end, Date.now()) + days * DAY).toISOString();
};

function Fields(p: {
  plans: AdminPlan[];
  form: Form;
  set: (f: Partial<Form>) => void;
  price?: number | null;
}) {
  const { plans, form, set } = p;
  return (
    <>
      <Field
        label="Olingan summa, soʻm"
        value={form.amount}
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
          // T-291: guruh narxi bo'lsa tarif almashganda ham summa shu qoladi
          onChange={(id) =>
            set({
              ...blank(
                plans.find((x) => x.id === id),
                p.price,
              ),
              note: form.note,
            })
          }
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
  if (plans.error) return <p className="text-sub text-danger">{plans.error.message}</p>;
  if (!plan) return <p className="text-sub text-hint">Avval Sozlamalarda tarif qoʻshing.</p>;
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
  const until = formatDate(extendsTo(paidUntil, plan.durationDays)).slice(0, 10);
  const running = paidUntil && new Date(paidUntil).getTime() > Date.now();
  return (
    <div className="space-y-3.5">
      <Fields plans={active} form={f} set={(x) => setForm({ ...f, ...x })} price={props.price} />
      <div className="rounded-ctl bg-soft px-3 py-2.5 text-sub" data-testid="cash-extends-to">
        <p>
          Obuna <b>{until}</b> gacha boʻladi. Oʻquvchi va ota-onasiga xabar boradi.
        </p>
        <p className="text-hint">
          {running
            ? `Hozirgi obuna (${formatDate(paidUntil).slice(0, 10)} gacha) ustiga +${plan.durationDays} kun`
            : `Bugundan boshlab ${plan.durationDays} kun`}
        </p>
      </div>
      <Button
        wide
        onClick={() => save.mutate(body)}
        disabled={save.isPending || !cashPaymentBody.safeParse(body).success}
      >
        Qabul qildim, {formatSum(body.amountUzs || 0)} soʻm
      </Button>
      {save.error && <p className="text-sub text-danger">{save.error.message}</p>}
    </div>
  );
}
