import { EXPIRING_DAYS } from "@samarqand/shared";
import { tashkentToday } from "../../lib/groups";
import { incomeOf, usePaymentStats } from "../stats/PaymentSection";
import { StatCard } from "../stats/StatCard";

const show = (n: number, filter: string) =>
  n > 0 ? { to: `/payments?filter=${filter}`, text: "Koʻrsatish" } : undefined;

/** To'lovlar sahifasi tepasida statistika (T-220): faqat ustozga (BR-B05); son bosilsa ro'yxat filtrlanadi */
export function PaymentsSummary() {
  const q = usePaymentStats(tashkentToday().slice(0, 7));
  if (!q.data) return null;
  const { now } = q.data;
  return (
    <section className="grid grid-cols-2 gap-2 lg:grid-cols-4" aria-label="Toʻlovlar statistikasi">
      <StatCard
        wide
        label="Shu oy tushumi"
        {...incomeOf(q.data)}
        link={{ to: "/stats", text: "Batafsil statistika" }}
      />
      <StatCard
        value={`${now.paying}/${now.accepted}`}
        label="Faol obunasi bor"
        link={show(now.paying, "paid")}
      />
      <StatCard value={now.unpaid} label="Toʻlamagan" link={show(now.unpaid, "unpaid")} />
      <StatCard
        wide
        value={now.expiring}
        label={`${EXPIRING_DAYS} kunda obunasi tugaydi`}
        link={show(now.expiring, "expiring")}
      />
    </section>
  );
}
