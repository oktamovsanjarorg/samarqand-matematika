import { EXPIRING_DAYS, formatSum, type PaymentStats } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { ErrorState, SkeletonList } from "../ui";
import { IncomeChart } from "./IncomeChart";
import { PaymentGroups } from "./PaymentGroups";
import { StatCard } from "./StatCard";

/** To'lov statistikasi (T-211): faqat ustozga, API ham faqat ustozga beradi (BR-B05) */
export const usePaymentStats = (month: string) =>
  useQuery({
    queryKey: ["payment-stats", month],
    queryFn: () => api.get<PaymentStats>(`/admin/stats/payments?month=${month}`),
    enabled: /^\d{4}-\d{2}$/.test(month),
  });

/** Tanlangan oy tushumi va izoh: to'lovlar soni, o'tgan oyga nisbatan o'zgarish (o'tgan oy bo'sh bo'lsa yo'q) */
export function incomeOf(s: PaymentStats) {
  const [prev, cur = { sumUzs: 0, count: 0 }] = s.months.slice(-2);
  const d = prev?.sumUzs ? Math.round(((cur.sumUzs - prev.sumUzs) / prev.sumUzs) * 100) : null;
  const change = d === null ? null : `oʻtgan oyga nisbatan ${d > 0 ? "+" : ""}${d}%`;
  return {
    value: `${formatSum(cur.sumUzs)} soʻm`,
    hint: [`${cur.count} ta toʻlov`, change].filter(Boolean).join(" · "),
  };
}

const listLink = (n: number, filter: string) =>
  n > 0 ? { to: `/students?filter=${filter}`, text: "Roʻyxat" } : undefined;

/** Hozirgi holat: oy tanloviga bog'liq emas */
export function NowTiles({ now }: { now: PaymentStats["now"] }) {
  return (
    <>
      <StatCard
        wide
        value={`${now.paying}/${now.accepted}`}
        label="Hozir faol obunasi bor"
        hint={`qabul qilingan ${now.accepted} oʻquvchidan`}
      />
      <StatCard value={now.unpaid} label="Hozir toʻlamagan" link={listLink(now.unpaid, "unpaid")} />
      <StatCard
        value={now.expiring}
        label={`${EXPIRING_DAYS} kunda obunasi tugaydi`}
        link={listLink(now.expiring, "expiring")}
      />
    </>
  );
}

function Body({ s }: { s: PaymentStats }) {
  const r = s.receipts;
  const sent = r.approved + r.rejected + r.pending;
  return (
    <>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        <StatCard wide label="Tushum" {...incomeOf(s)} />
        <StatCard
          value={s.payers.first}
          label="Birinchi marta toʻlagan"
          hint={`${s.payers.renewed} kishi obunasini uzaytirgan`}
        />
        <StatCard value={s.lapsed} label="Obunasi tugab, uzaytirmagan" />
        <NowTiles now={s.now} />
      </div>
      <PaymentGroups rows={s.groups} />
      <IncomeChart months={s.months} />
      <p className="text-sm text-hint" data-testid="receipts">
        {sent === 0
          ? "Bu oyda chek yuborilmagan"
          : `Bu oyda ${sent} ta chek yuborilgan: ${r.approved} tasdiqlangan, ${r.rejected} rad etilgan, ${r.pending} kutilmoqda`}
      </p>
    </>
  );
}

/** Statistika sahifasida "To'lovlar" bo'limi */
export function PaymentSection({ month }: { month: string }) {
  const q = usePaymentStats(month);
  return (
    <section className="space-y-2" aria-label="Toʻlovlar statistikasi">
      <h2 className="text-lg font-bold">Toʻlovlar</h2>
      {q.isPending && <SkeletonList rows={2} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && <Body s={q.data} />}
    </section>
  );
}
