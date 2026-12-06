import { formatSum, type PaymentGroupRow } from "@samarqand/shared";
import { Link } from "react-router-dom";

/**
 * T-290: guruhlar bo'yicha to'lov holati: kimda qarzdor ko'p. "To'lamagan" soni bosilsa shu guruhning
 * to'lamaganlar ro'yxati ochiladi (O'quvchilar sahifasi, ?filter=unpaid&group=)
 */
export function PaymentGroups({ rows }: { rows: PaymentGroupRow[] }) {
  if (!rows.length) return null;
  return (
    <div className="card space-y-2 overflow-x-auto" data-testid="payment-groups">
      <h3 className="font-bold">Guruhlar boʻyicha</h3>
      <table className="w-full min-w-[22rem] text-sm">
        <thead>
          <tr className="text-left text-xs text-hint">
            <th className="py-1.5 font-semibold">Guruh</th>
            <th className="py-1.5 text-right font-semibold">Toʻlagan</th>
            <th className="py-1.5 text-right font-semibold">Toʻlamagan</th>
            <th className="py-1.5 text-right font-semibold">Oy tushumi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-hint/10">
          {rows.map((g) => (
            <tr key={g.id} data-testid="payment-group">
              <td className="py-2 pr-2 font-semibold">{g.name}</td>
              <td className="py-2 text-right tabular-nums">
                {g.paying}/{g.members}
              </td>
              <td className="py-2 text-right tabular-nums">
                {g.unpaid > 0 ? (
                  <Link
                    to={`/students?filter=unpaid&group=${g.id}`}
                    className="font-bold text-danger underline-offset-2 hover:underline"
                    aria-label={`${g.name}: toʻlamagan ${g.unpaid} ta, roʻyxatni ochish`}
                  >
                    {g.unpaid}
                  </Link>
                ) : (
                  <span className="text-success">0</span>
                )}
              </td>
              <td className="whitespace-nowrap py-2 pl-2 text-right tabular-nums">
                {formatSum(g.incomeUzs)} soʻm
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
