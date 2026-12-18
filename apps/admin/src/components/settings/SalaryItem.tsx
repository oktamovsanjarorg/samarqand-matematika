import { formatSum, type SalaryPaid, type SalaryRow } from "@samarqand/shared";
import { Button, Field, Tag } from "@samarqand/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/labels";

const digits = (v: string) => Number(v.replace(/\D/g, "")) || 0;
const day = (iso: string) => formatDate(iso).slice(0, 10);

function useRefresh() {
  const qc = useQueryClient();
  return () => Promise.all(["salaries", "income"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
}

/** Belgilangan oylik: har oy chiqarishda shu summa taklif qilinadi */
function FixedSalary({ r }: { r: SalaryRow }) {
  const refresh = useRefresh();
  const [value, setValue] = useState(r.salaryUzs ? String(r.salaryUzs) : "");
  const save = useMutation({
    mutationFn: () =>
      api.put(`/admin/staff/${r.staffId}/salary`, { salaryUzs: value.trim() ? digits(value) : null }),
    onSuccess: refresh,
  });
  return (
    <div className="flex flex-wrap items-end gap-2">
      <Field
        label="Belgilangan oylik, soʻm"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        inputMode="numeric"
        className="min-w-40 flex-1"
      />
      <Button variant="secondary" onClick={() => save.mutate()} disabled={save.isPending}>
        Saqlash
      </Button>
      {save.error && <p className="w-full text-sub text-danger">{save.error.message}</p>}
    </div>
  );
}

/** Shu oy uchun oylik chiqarish: summa belgilanganidan olinadi, o'zgartirsa bo'ladi */
function PayForm({ r, month }: { r: SalaryRow; month: string }) {
  const refresh = useRefresh();
  const [amount, setAmount] = useState(r.salaryUzs ? String(r.salaryUzs) : "");
  const [note, setNote] = useState("");
  const sum = digits(amount);
  const pay = useMutation({
    mutationFn: () =>
      api.post("/admin/salaries", { staffId: r.staffId, month, amountUzs: sum, note: note || undefined }),
    onSuccess: refresh,
  });
  return (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <Field
          label="Summa, soʻm"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="numeric"
        />
        <Field label="Izoh" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
      </div>
      <Button onClick={() => pay.mutate()} disabled={sum < 1000 || pay.isPending}>
        {sum >= 1000 ? `Oylik chiqarildi: ${formatSum(sum)} soʻm` : "Summani kiriting"}
      </Button>
      {pay.error && <p className="text-sub text-danger">{pay.error.message}</p>}
    </div>
  );
}

function Paid({ p }: { p: SalaryPaid }) {
  const refresh = useRefresh();
  const cancel = useMutation({ mutationFn: () => api.del(`/admin/salaries/${p.id}`), onSuccess: refresh });
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="salary-paid">
      <Tag tone="ok">{`Toʻlandi ${day(p.paidAt)}`}</Tag>
      <span className="font-semibold tabular-nums">{formatSum(p.amountUzs)} soʻm</span>
      {p.note && <span className="text-sub text-hint">{p.note}</span>}
      <Button size="sm" variant="secondary" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
        Bekor qilish
      </Button>
    </div>
  );
}

function History({ staffId }: { staffId: string }) {
  const q = useQuery({
    queryKey: ["salaries", "history", staffId],
    queryFn: () => api.get<SalaryPaid[]>(`/admin/staff/${staffId}/salaries`),
  });
  if (!q.data) return null;
  if (!q.data.length) return <p className="text-sub text-hint">Hali oylik chiqarilmagan</p>;
  return (
    <ul className="space-y-1 text-sub" data-testid="salary-history">
      {q.data.map((p) => (
        <li key={p.id} className="flex justify-between gap-2">
          <span>{p.month}</span>
          <span className="tabular-nums text-hint">
            {formatSum(p.amountUzs)} soʻm · {day(p.paidAt)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** t1218: bitta yordamchining oyligi: belgilangan summa, shu oy holati, tarix */
export function SalaryItem({ r, month }: { r: SalaryRow; month: string }) {
  const [history, setHistory] = useState(false);
  return (
    <li className="space-y-3 rounded-xl border border-hint/15 p-3" data-testid="salary">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold">
          {r.name}
          {!r.active && <span className="ml-2 text-sub font-normal text-hint">(yordamchi emas)</span>}
        </p>
        <Button size="sm" variant="secondary" onClick={() => setHistory(!history)} aria-expanded={history}>
          {history ? "Tarixni yopish" : "Tarix"}
        </Button>
      </div>
      {r.paid ? <Paid p={r.paid} /> : r.active && <PayForm key={r.salaryUzs} r={r} month={month} />}
      {r.active && <FixedSalary key={`f${r.salaryUzs}`} r={r} />}
      {history && <History staffId={r.staffId} />}
    </li>
  );
}
