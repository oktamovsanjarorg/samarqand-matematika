import { EXPIRING_DAYS, formatSum, type PaymentStats } from "@samarqand/shared";
import { Block, List, Row } from "@samarqand/ui";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { LinkRow } from "../today/LinkRow";
import { ErrorState, SkeletonList } from "../ui";
import { IncomeChart } from "./IncomeChart";
import { PaymentGroups } from "./PaymentGroups";

/** To'lov statistikasi (T-211): faqat ustozga, API ham faqat ustozga beradi (BR-B05) */
export const paymentStatsQuery = (month: string) =>
  queryOptions({
    queryKey: ["payment-stats", month],
    queryFn: () => api.get<PaymentStats>(`/admin/stats/payments?month=${month}`),
  });

export const usePaymentStats = (month: string) =>
  useQuery({ ...paymentStatsQuery(month), enabled: /^\d{4}-\d{2}$/.test(month) });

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

const list = (filter: string) => `/students?filter=${filter}`;

function CountRow(p: { title: string; n: number; to?: string; bad?: boolean }) {
  const value = <span className={p.bad && p.n > 0 ? "text-danger" : undefined}>{p.n}</span>;
  if (p.to && p.n > 0) return <LinkRow to={p.to} title={p.title} value={value} />;
  return <Row title={p.title} value={value} />;
}

/** Tanlangan oy tushumi: grafik, summa va o'tgan oyga nisbatan o'zgarish */
function Income({ s }: { s: PaymentStats }) {
  const income = incomeOf(s);
  return (
    <Block title="Oylik tushum" testId="income-hero">
      <IncomeChart months={s.months} />
      <p className="mt-2 text-sub text-hint">
        Tushum: <b className="text-text">{income.value}</b>, {income.hint}
      </p>
    </Block>
  );
}

function Body({ s }: { s: PaymentStats }) {
  const r = s.receipts;
  const sent = r.approved + r.rejected + r.pending;
  const now = s.now;
  return (
    <>
      <Income s={s} />
      <Block title="Shu oyda" flush>
        <List>
          <CountRow title="Birinchi marta toʻlagan" n={s.payers.first} />
          <CountRow title="Uzaytirgan" n={s.payers.renewed} />
          <CountRow title="Uzaytirmagan" n={s.lapsed} bad />
        </List>
      </Block>
      <Block title="Hozir" flush>
        <List>
          <Row title="Faol toʻlovi bor" value={`${now.paying}/${now.accepted}`} />
          <CountRow title="Toʻlamagan" n={now.unpaid} to={list("unpaid")} bad />
          <CountRow
            title={`${EXPIRING_DAYS} kunda tugaydi`}
            n={now.expiring}
            to="/payments?filter=expiring"
          />
          {now.free > 0 && <Row title="Bepul (toʻlamaydi)" value={String(now.free)} />}
        </List>
      </Block>
      <PaymentGroups rows={s.groups} />
      <p className="px-4 text-sub text-hint md:px-0" data-testid="receipts">
        {sent === 0
          ? "Bu oyda chek yuborilmagan"
          : `Bu oyda ${sent} ta chek yuborilgan: ${r.approved} tasdiqlangan, ${r.rejected} rad etilgan, ${r.pending} kutilmoqda`}
      </p>
    </>
  );
}

/** Statistika sahifasida "To'lov" bo'limi */
export function PaymentSection({ month }: { month: string }) {
  const q = usePaymentStats(month);
  return (
    <section className="flex flex-col gap-2.5" aria-label="Toʻlovlar statistikasi">
      {q.isPending && <SkeletonList rows={2} />}
      {q.isError && <ErrorState message={q.error.message} onRetry={() => q.refetch()} />}
      {q.data && <Body s={q.data} />}
    </section>
  );
}
