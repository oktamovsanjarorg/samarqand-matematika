import { formatSum, type SalaryPaid } from "@samarqand/shared";
import { Button, Field, Tag } from "@samarqand/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";

const digits = (v: string) => Number(v.replace(/\D/g, "")) || 0;
export const day = (iso: string) => formatDate(iso).slice(0, 10);

/** Oylik o'zgargach karta, oylar ro'yxati va tushum yangilanadi */
export function useRefreshSalary() {
  const qc = useQueryClient();
  return () =>
    Promise.all(["staff-card", "salaries", "income"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

/** Belgilangan oylik: har oy chiqarishda shu summa taklif qilinadi */
export function FixedSalary({ staffId, salaryUzs }: { staffId: string; salaryUzs: number | null }) {
  const refresh = useRefreshSalary();
  const [value, setValue] = useState(salaryUzs ? String(salaryUzs) : "");
  const dirty = digits(value) !== (salaryUzs ?? 0);
  const save = useMutation({
    mutationFn: () =>
      api.put(`/admin/staff/${staffId}/salary`, { salaryUzs: value.trim() ? digits(value) : null }),
    onSuccess: refresh,
  });
  return (
    <div className="space-y-2">
      <div className="flex items-end gap-2">
        <Field
          label="Oyiga, soʻm"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          inputMode="numeric"
          className="min-w-0 flex-1"
        />
        <Button variant="secondary" onClick={() => save.mutate()} disabled={!dirty || save.isPending}>
          Saqlash
        </Button>
      </div>
      {save.error && <p className="text-sub text-danger">{save.error.message}</p>}
    </div>
  );
}

/** Tanlangan oy uchun oylik chiqarish: summa belgilanganidan olinadi, o'zgartirsa bo'ladi */
export function PayForm({
  staffId,
  month,
  salaryUzs,
}: {
  staffId: string;
  month: string;
  salaryUzs: number | null;
}) {
  const refresh = useRefreshSalary();
  const [amount, setAmount] = useState(salaryUzs ? String(salaryUzs) : "");
  const [note, setNote] = useState("");
  const sum = digits(amount);
  const pay = useMutation({
    mutationFn: () =>
      api.post("/admin/salaries", { staffId, month, amountUzs: sum, note: note || undefined }),
    onSuccess: refresh,
  });
  return (
    <div className="space-y-2.5">
      <div className="grid gap-2 sm:grid-cols-2">
        <Field
          label="Summa, soʻm"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="numeric"
        />
        <Field label="Izoh" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
      </div>
      <Button wide onClick={() => pay.mutate()} disabled={sum < 1000 || pay.isPending}>
        {sum >= 1000 ? `Oylik chiqarildi: ${formatSum(sum)} soʻm` : "Summani kiriting"}
      </Button>
      {pay.error && <p className="text-sub text-danger">{pay.error.message}</p>}
    </div>
  );
}

/** Chiqarilgan oylik: sana, summa va bekor qilish */
export function PaidLine({ p }: { p: SalaryPaid }) {
  const refresh = useRefreshSalary();
  const cancel = useMutation({ mutationFn: () => api.del(`/admin/salaries/${p.id}`), onSuccess: refresh });
  return (
    <div className="space-y-2" data-testid="salary-paid">
      <div className="flex flex-wrap items-center gap-2">
        <Tag tone="ok">{`Toʻlandi ${day(p.paidAt)}`}</Tag>
        <span className="font-semibold tabular-nums">{formatSum(p.amountUzs)} soʻm</span>
      </div>
      {p.note && <p className="text-sub text-hint">{p.note}</p>}
      <Button size="sm" variant="secondary" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
        Bekor qilish
      </Button>
      {cancel.error && <p className="text-sub text-danger">{cancel.error.message}</p>}
    </div>
  );
}
