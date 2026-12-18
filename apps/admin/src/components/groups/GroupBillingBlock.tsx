import {
  GROUP_BILLING_HINTS,
  GROUP_BILLING_LABELS,
  GROUP_BILLING_MODES,
  groupBillingBody,
  type AdminGroupDetail,
  type GroupBillingMode,
} from "@samarqand/shared";
import { Block, Button, Chips, Field, Note } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";

const OPTIONS = GROUP_BILLING_MODES.map((value) => ({ value, label: GROUP_BILLING_LABELS[value] }));

interface Form {
  mode: GroupBillingMode;
  day: string;
  term: string;
}

function ModeFields({ form, set }: { form: Form; set: (p: Partial<Form>) => void }) {
  if (form.mode === "CALENDAR")
    return (
      <Field
        label="Har oyning nechanchi sanasigacha (1–28)"
        inputMode="numeric"
        value={form.day}
        onChange={(e) => set({ day: e.target.value.replace(/\D/g, "").slice(0, 2) })}
      />
    );
  if (form.mode === "TERM")
    return (
      <Field
        label="Hamma qaysi sanagacha toʻlaydi"
        type="date"
        value={form.term}
        onChange={(e) => set({ term: e.target.value })}
      />
    );
  return null;
}

/** t1218: guruh to'lov turi. Faqat ustoz (BR-B05). Mavjud obunalar o'zgarmaydi, keyingi to'lovlarga amal qiladi */
export function GroupBillingBlock({ g }: { g: AdminGroupDetail }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<Form>({
    mode: g.billing.mode,
    day: g.billing.billingDay ? String(g.billing.billingDay) : "",
    term: g.billing.termEndsAt ?? "",
  });
  const body = {
    mode: form.mode,
    billingDay: form.mode === "CALENDAR" && form.day ? Number(form.day) : null,
    termEndsAt: form.mode === "TERM" && form.term ? form.term : null,
  };
  const save = useMutation({
    mutationFn: () => api.put(`/admin/groups/${g.id}/billing`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["groups"] }),
  });
  const set = (p: Partial<Form>) => {
    save.reset();
    setForm((f) => ({ ...f, ...p }));
  };
  return (
    <Block title="Toʻlov turi" testId="group-billing">
      <div className="flex flex-col gap-3.5">
        <Chips
          inBlock
          label="Toʻlov turi"
          options={OPTIONS}
          value={form.mode}
          onChange={(mode) => set({ mode })}
        />
        <ModeFields form={form} set={set} />
        <Note>{GROUP_BILLING_HINTS[form.mode]} Oʻzgarish faqat keyingi toʻlovlarga taʼsir qiladi.</Note>
        {save.error && <p className="text-sub text-danger">{save.error.message}</p>}
        <Button
          wide
          disabled={!groupBillingBody.safeParse(body).success || save.isPending}
          onClick={() => save.mutate()}
          variant={save.isSuccess ? "secondary" : "primary"}
        >
          {save.isSuccess ? "Saqlandi" : "Saqlash"}
        </Button>
      </div>
    </Block>
  );
}
