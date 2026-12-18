import { Block, cx } from "@samarqand/ui";
import { monthName } from "../../lib/today";
import { growthText, monthly } from "./growth";
import type { ResultItem } from "./results";

/** "Oʻsishim": oylik o'rtacha natija ustunlarda va so'z bilan */
export function Growth({ items }: { items: ResultItem[] }) {
  const months = monthly(items);
  if (!months.length) return null;
  const { text, diff } = growthText(months);
  const down = diff?.endsWith("past");
  return (
    <Block title="Oʻsishim" testId="tiles">
      <ol className="flex items-end gap-3.5" aria-label="Oylik oʻrtacha natija">
        {months.map((m, i) => {
          const last = i === months.length - 1;
          return (
            <li key={m.month} className="flex flex-1 flex-col items-center gap-1">
              <span className={cx("text-sm font-bold", last ? "text-brand" : "text-hint")}>{m.percent}%</span>
              <span
                aria-hidden="true"
                className={cx("w-full rounded-md", last ? "bg-brand" : "bg-field")}
                style={{ height: `${Math.max(4, Math.round(m.percent * 0.96))}px` }}
              />
              <span className="text-cap font-normal text-hint">{monthName(`${m.month}-01`).slice(0, 3)}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3">
        {text}
        {diff && <b className={down ? "text-danger" : "text-success"}>{diff}</b>}
        {diff && "."}
      </p>
    </Block>
  );
}
