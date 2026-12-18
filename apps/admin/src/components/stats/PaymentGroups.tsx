import type { PaymentGroupRow } from "@samarqand/shared";
import { Block } from "@samarqand/ui";
import { Meter } from "./Meter";

/**
 * T-290, R-11 (panel-20): guruhlar bo'yicha to'laganlar ulushi. Qarzdori bor guruh bosilsa shu guruhning
 * to'lamaganlar ro'yxati ochiladi (O'quvchilar sahifasi, ?filter=unpaid&group=)
 */
export function PaymentGroups({ rows }: { rows: PaymentGroupRow[] }) {
  if (!rows.length) return null;
  return (
    <Block title="Guruhlar: toʻlaganlar" testId="payment-groups">
      <ul>
        {rows.map((g) => (
          <Meter
            key={g.id}
            testId="payment-group"
            name={g.name}
            value={`${g.paying}/${g.members}`}
            percent={g.members ? (g.paying / g.members) * 100 : 0}
            to={g.unpaid > 0 ? `/students?filter=unpaid&group=${g.id}` : undefined}
            linkLabel={`${g.name}: ${g.paying}/${g.members} toʻlagan, toʻlamagan ${g.unpaid} ta, roʻyxatni ochish`}
          />
        ))}
      </ul>
    </Block>
  );
}
