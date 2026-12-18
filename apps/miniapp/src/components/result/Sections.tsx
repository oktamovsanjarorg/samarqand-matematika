import { Block, cx } from "@samarqand/ui";

export interface SectionRow {
  title: string;
  /** "1/2": to'g'ri va jami */
  ratio: string;
  /** "1.5/1.5" yoki "12 ball" */
  value: string;
  percent: number;
}

/** Bo'limlar bo'yicha: chiziq, to'g'rilar va ball; eng zaif bo'lim so'z bilan */
export function Sections(p: { rows: SectionRow[]; weak?: string; testId: string }) {
  if (!p.rows.length) return null;
  return (
    <Block title="Boʻlimlar" testId={p.testId}>
      <ul className="flex flex-col gap-3">
        {p.rows.map((s) => (
          <li key={s.title}>
            <p className="mb-1 flex gap-3 text-sub">
              <span className="min-w-0 flex-1 font-semibold">{s.title}</span>
              <span className="tabular-nums text-hint">{s.ratio}</span>
              <b className="min-w-14 text-right tabular-nums">{s.value}</b>
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-line">
              <div
                className={cx("h-full rounded-full", s.percent >= 60 ? "bg-brand" : "bg-danger")}
                style={{ width: `${s.percent}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      {p.weak && <p className="mt-3 text-sub text-danger">{p.weak}</p>}
    </Block>
  );
}
