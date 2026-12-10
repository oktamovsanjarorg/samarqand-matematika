import type { ChildPeriod, ChildProgress } from "@samarqand/shared";
import { Facts } from "./Facts";
import { attendancePercent, dayMonth, hasData, monthYear } from "./growth";
import { monthFacts } from "./lessons";

const pct = (n: number | null) => (n === null ? "Yoʻq" : `${n}%`);
const homework = ({ homework: h }: ChildPeriod) => {
  const all = h.done + h.partial + h.notDone;
  return all ? `${h.done}/${all}` : "Yoʻq";
};

/** Oylar jadvali: yangisi birinchi, yozuvsiz oylar chiqmaydi */
function Months({ months }: { months: ChildPeriod[] }) {
  const rows = months.filter(hasData).reverse();
  if (!rows.length) return null;
  return (
    <table className="w-full text-sm tabular-nums" data-testid="history-months">
      <caption className="pb-1 text-left font-bold">Oylar boʻyicha</caption>
      <thead>
        <tr className="text-xs text-hint">
          <th className="py-1.5 text-left font-semibold">Oy</th>
          <th className="py-1.5 text-right font-semibold">Davomat</th>
          <th className="py-1.5 text-right font-semibold">Vazifa</th>
          <th className="py-1.5 text-right font-semibold">Testlar</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-hint/10">
        {rows.map((m) => (
          <tr key={m.start}>
            <th className="py-2 text-left font-semibold">{monthYear(m.start)}</th>
            <td className="py-2 text-right">{pct(attendancePercent(m))}</td>
            <td className="py-2 text-right">{homework(m)}</td>
            <td className="py-2 text-right font-bold">{pct(m.averagePercent)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Butun davr (T-355, BR-PA02): birinchi yozuvdan bugungacha yakun va oylar jadvali */
export function AllTime({ d }: { d: ChildProgress }) {
  const { total } = d;
  return (
    <div className="space-y-4" data-testid="growth-all">
      <div>
        <p className="font-bold">
          {dayMonth(total.start)}.{total.start.slice(0, 4)} dan bugungacha
        </p>
        {total.averagePercent === null ? (
          <p className="text-sm text-hint">Hali test natijasi yoʻq</p>
        ) : (
          <p className="flex items-baseline gap-2">
            <span className="text-4xl font-extrabold tabular-nums">{total.averagePercent}%</span>
            <span className="text-sm text-hint">testlar oʻrtachasi</span>
          </p>
        )}
      </div>
      <Facts items={monthFacts(total, d.days, false)} />
      <Months months={d.history} />
    </div>
  );
}
