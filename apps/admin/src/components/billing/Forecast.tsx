import { formatSum, type IncomeForecast } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";

function Line({ label, sum }: { label: string; sum: number }) {
  return (
    <p className="flex items-baseline justify-between gap-x-4">
      <span className="min-w-0 text-hint">{label}</span>
      <span className="whitespace-nowrap font-semibold tabular-nums">{formatSum(sum)} soʻm</span>
    </p>
  );
}

/** Oy oxirigacha kutilayotgan tushum (T-364, BR-B11): faqat ustozga. To'lov kiritilsa yangilanadi */
export function Forecast() {
  const q = useQuery({
    queryKey: ["income", "forecast"],
    queryFn: () => api.get<IncomeForecast>("/admin/income/forecast"),
  });
  if (!q.data) return null;
  const { receivedUzs, unpaid, due, noPrice } = q.data;
  if (!unpaid.count && !due.count) return null;
  return (
    <section className="card space-y-1 text-sm" aria-label="Kutilayotgan tushum" data-testid="forecast">
      <h2 className="font-bold">Kutilayotgan tushum</h2>
      <Line label="Shu oy tushgani" sum={receivedUzs} />
      <Line label={`Toʻlamaganlardan (${unpaid.count} oʻquvchi)`} sum={unpaid.sumUzs} />
      <Line label={`Shu oy tugaydiganlardan (${due.count} oʻquvchi)`} sum={due.sumUzs} />
      <p className="flex flex-wrap justify-between gap-x-4 border-t border-hint/15 pt-2 text-base font-extrabold">
        <span>Hamma toʻlasa, oy oxirida</span>
        <span className="whitespace-nowrap tabular-nums text-brand">
          {formatSum(receivedUzs + unpaid.sumUzs + due.sumUzs)} soʻm
        </span>
      </p>
      {noPrice > 0 && (
        <p className="text-xs text-hint">
          {noPrice} oʻquvchi hisobga kirmadi: guruh narxi ham, oldingi toʻlovi ham yoʻq. Narxni Guruhlar
          boʻlimida kiriting.
        </p>
      )}
    </section>
  );
}
