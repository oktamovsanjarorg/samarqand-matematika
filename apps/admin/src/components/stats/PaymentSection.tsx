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
        link={now.expiring > 0 ? { to: "/payments?filter=expiring", text: "Roʻyxat" } : undefined}
      />
    </>
  );
}

/** T-300: bo'limning boshi: shu oy tushumi katta va alohida */
function Hero({ s }: { s: PaymentStats }) {
  const income = incomeOf(s);
  return (
    <div className="card space-y-1 bg-brand text-white" data-testid="income-hero">
      <p className="text-sm font-semibold opacity-80">Tushum</p>
      <p className="text-3xl font-extrabold tabular-nums sm:text-4xl">{income.value}</p>
      <p className="text-sm opacity-80">{income.hint}</p>
    </div>
  );
}

function Body({ s }: { s: PaymentStats }) {
  const r = s.receipts;
  const sent = r.approved + r.rejected + r.pending;
  return (
    <>
      <Hero s={s} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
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
    <section className="space-y-3" aria-label="Toʻlovlar statistikasi">
      {q.isPending && <SkeletonList rows={2} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && <Body s={q.data} />}
    </section>
  );
}
