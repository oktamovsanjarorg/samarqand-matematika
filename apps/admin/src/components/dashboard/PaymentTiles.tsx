import { tashkentToday } from "../../lib/groups";
import { incomeOf, usePaymentStats } from "../stats/PaymentSection";
import { StatCard } from "../stats/StatCard";

/**
 * Bosh sahifada to'lovlar (T-211): faqat ustozga (BR-B05). Tugayotganlar "Kutayotgan ishlar"da bor,
 * shuning uchun bu yerda takrorlanmaydi; batafsili Statistika sahifasida.
 */
export function PaymentTiles() {
  const q = usePaymentStats(tashkentToday().slice(0, 7));
  if (!q.data) return null;
  const { now } = q.data;
  return (
    <section className="space-y-2" aria-label="Toʻlovlar">
      <h2 className="font-bold">Toʻlovlar</h2>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
        <StatCard
          wide
          label="Shu oy tushumi"
          {...incomeOf(q.data)}
          link={{ to: "/stats", text: "Batafsil statistika" }}
        />
        <StatCard
          value={`${now.paying}/${now.accepted}`}
          label="Faol obunasi bor"
          hint={`qabul qilingan ${now.accepted} oʻquvchidan`}
        />
        <StatCard
          value={now.unpaid}
          label="Toʻlamagan"
          link={now.unpaid ? { to: "/students?filter=unpaid", text: "Roʻyxat" } : undefined}
        />
      </div>
    </section>
  );
}
