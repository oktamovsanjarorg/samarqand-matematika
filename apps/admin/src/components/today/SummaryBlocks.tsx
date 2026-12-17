import type { AdminDashboard } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { Link } from "react-router-dom";
import { formatSum } from "@samarqand/shared";
import { tashkentToday } from "../../lib/groups";
import { usePaymentStats } from "../stats/PaymentSection";
import { monthName } from "./date";

const more = (to: string, text: string) => (
  <Link to={to} className="text-sub font-semibold text-link">
    {text}
  </Link>
);

/** T-211, R-06: shu oy tushumi va to'lagan ulushi. Faqat ustozga (BR-B05); batafsili To'lovlar va Statistikada */
export function IncomeBlock() {
  const month = tashkentToday().slice(0, 7);
  const q = usePaymentStats(month);
  if (!q.data) return null;
  const sum = q.data.months.at(-1)?.sumUzs ?? 0;
  const { paying, accepted, unpaid } = q.data.now;
  const share = accepted ? Math.round((paying / accepted) * 100) : 0;
  return (
    <Block title={`${monthName(month)} tushumi`} action={more("/payments", "Toʻlovlar")} testId="income">
      <div>
        <p>
          <span className="text-[28px] font-bold tabular-nums">{formatSum(sum)}</span> soʻm
        </p>
        <div className="mb-2 mt-2.5 h-2 overflow-hidden rounded-full bg-track" aria-hidden="true">
          <div className="h-full rounded-full bg-tile" style={{ width: `${share}%` }} />
        </div>
        <p className="text-sub text-hint">
          {`Faol toʻlovi bor: ${paying} / ${accepted}.`}
          {unpaid > 0 && ` ${unpaid} kishi hali toʻlamagan`}
        </p>
      </div>
    </Block>
  );
}

function Line({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span>{label}</span>
      <b className="tabular-nums">{value}</b>
    </div>
  );
}

/** R-06: qisqa faollik: bugun kirgan, 7 kunda faol, ota-onasi ulangan (T-105) */
export function ActivityBlock({ s, teacher }: { s: AdminDashboard["stats"]; teacher: boolean }) {
  return (
    <Block title="Faollik" action={more("/stats", "Statistika")} testId="activity">
      <Line label="Bugun ilovaga kirgan" value={s.activeToday} />
      <Line label="7 kunda faol" value={s.activeWeek} />
      <Line label="Ota-onasi ulangan" value={`${s.parentsLinked} / ${s.students}`} />
      {/* T-137: eslatma e'loni faqat ustozga (yordamchida e'lon sahifasi yo'q) */}
      {teacher && s.parentsLinked < s.students && (
        <Link
          to="/broadcast?audience=unlinked"
          className="inline-flex min-h-tap items-center text-sub font-semibold text-link"
        >
          Ulanmaganlarga eslatma
        </Link>
      )}
    </Block>
  );
}
