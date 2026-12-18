import { formatSum, studentPricingBody, type AdminStudentCard } from "@samarqand/shared";
import { Block, Button, Field, Note, Segment } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";

type Mode = "full" | "discount" | "free";
type Kind = "pct" | "uzs";
interface Form {
  mode: Mode;
  kind: Kind;
  value: string;
}

const MODES: { value: Mode; label: string }[] = [
  { value: "full", label: "Toʻliq narx" },
  { value: "discount", label: "Chegirma" },
  { value: "free", label: "Bepul" },
];
const KINDS: { value: Kind; label: string }[] = [
  { value: "pct", label: "Foiz, %" },
  { value: "uzs", label: "Summa, soʻm" },
];

function initial(c: AdminStudentCard): Form {
  const d = c.student.discount;
  if (c.student.accessMode === "FREE") return { mode: "free", kind: "pct", value: "" };
  if (!d) return { mode: "full", kind: "pct", value: "" };
  return d.pct !== null
    ? { mode: "discount", kind: "pct", value: String(d.pct) }
    : { mode: "discount", kind: "uzs", value: String(d.uzs ?? "") };
}

const toBody = (f: Form) => {
  const n = f.mode === "discount" ? Number(f.value.replace(/\s/g, "")) : null;
  return {
    free: f.mode === "free",
    discountPct: f.kind === "pct" ? n : null,
    discountUzs: f.kind === "uzs" ? n : null,
  };
};

function useSave(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (f: Form) => api.put(`/admin/students/${id}/pricing`, toBody(f)),
    onSuccess: () => {
      for (const key of ["student", "students", "groups", "payments", "payment-stats"])
        void qc.invalidateQueries({ queryKey: [key] });
    },
  });
}

const HINT: Record<Mode, string> = {
  full: "Guruhning oylik narxi toʻliq olinadi.",
  discount: "Oylik hisob, qarz va kutilayotgan tushum shu narx bilan hisoblanadi.",
  free: "Toʻlov qilmaydi: qarzdorlar roʻyxatiga, eslatmalarga va ota-onaga toʻlov xabarlariga tushmaydi.",
};

function DiscountFields(p: { form: Form; set: (f: Partial<Form>) => void; error?: string }) {
  const { form, set } = p;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Segment label="Chegirma turi" options={KINDS} value={form.kind} onChange={(kind) => set({ kind })} />
      <Field
        className="min-w-[8rem] flex-1"
        label={form.kind === "pct" ? "Chegirma, %" : "Chegirma, soʻm"}
        value={form.value}
        onChange={(e) => set({ value: e.target.value })}
        inputMode="numeric"
        error={p.error}
      />
    </div>
  );
}

/** T-398 (BR-B12): o'quvchining to'lov rejimi: to'liq narx, chegirma (foiz yoki summa) yoki bepul. Faqat ustoz */
export function PricingBlock({ c }: { c: AdminStudentCard }) {
  const [form, setForm] = useState<Form>(() => initial(c));
  const save = useSave(c.student.id);
  const set = (p: Partial<Form>) => {
    save.reset();
    setForm((f) => ({ ...f, ...p }));
  };
  const check = studentPricingBody.safeParse(toBody(form));
  const error = form.value && !check.success ? check.error.issues[0]?.message : undefined;
  return (
    <Block title="Toʻlov rejimi" testId="student-pricing">
      <div className="space-y-3">
        <Segment label="Toʻlov rejimi" options={MODES} value={form.mode} onChange={(mode) => set({ mode })} />
        {form.mode === "discount" && <DiscountFields form={form} set={set} error={error} />}
        <Note>{HINT[form.mode]}</Note>
        {c.priceUzs !== null && (
          <p className="text-sub text-hint" data-testid="student-price">
            Hozirgi oylik narxi: <b className="text-text">{formatSum(c.priceUzs)} soʻm</b>
          </p>
        )}
        {save.error && <p className="text-sub text-danger">{save.error.message}</p>}
        <Button
          wide
          disabled={!check.success || save.isPending}
          onClick={() => save.mutate(form)}
          variant={save.isSuccess ? "secondary" : "primary"}
        >
          {save.isSuccess ? "Saqlandi" : "Saqlash"}
        </Button>
      </div>
    </Block>
  );
}
