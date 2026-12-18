import { Block, cx, Panjara, PanjaraLegend, type PanjaraCell } from "@samarqand/ui";
import { useState } from "react";

const ROW = 10;
const TONE: Record<PanjaraCell, string> = {
  full: "bg-success/10 text-success",
  miss: "bg-danger/10 text-danger",
  half: "bg-accent/10 text-accent",
  none: "bg-soft text-hint",
};
const MARK: Record<PanjaraCell, string> = { full: "✓", miss: "✕", half: "~", none: "–" };

function Numbers({ cells, notes }: { cells: PanjaraCell[]; notes?: string[] }) {
  return (
    <ol className="grid grid-cols-6 gap-1.5" data-testid="answer-numbers">
      {cells.map((c, i) => (
        <li key={i} className={cx("rounded-lg py-1.5 text-center text-sm font-bold tabular-nums", TONE[c])}>
          {i + 1}
          <span className="block text-cap">{(c === "full" && notes?.[i]) || MARK[c]}</span>
        </li>
      ))}
    </ol>
  );
}

function Grid({ cells }: { cells: PanjaraCell[] }) {
  const rows = Array.from({ length: Math.ceil(cells.length / ROW) }, (_, r) =>
    cells.slice(r * ROW, (r + 1) * ROW),
  );
  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((row, r) => {
        const right = row.filter((c) => c === "full").length;
        const label = `${r * ROW + 1}–${r * ROW + row.length}-savollar: ${right} tasi toʻgʻri`;
        return <Panjara key={r} cells={row} label={label} side={28} />;
      })}
    </div>
  );
}

/** "Har savol": panjara, "Raqamlari" bosilsa raqamli katakchalar (`notes`: to'g'ri savol balli) */
export function Answers({ cells, notes }: { cells: PanjaraCell[]; notes?: string[] }) {
  const [numbers, setNumbers] = useState(false);
  if (!cells.length) return null;
  return (
    <Block
      title="Har savol"
      action={
        <button
          type="button"
          onClick={() => setNumbers((v) => !v)}
          className="tap min-h-tap px-1 text-sm font-semibold text-link"
        >
          {numbers ? "Panjara" : "Raqamlari"}
        </button>
      }
    >
      {numbers ? <Numbers cells={cells} notes={notes} /> : <Grid cells={cells} />}
      <div className="mt-2">
        <PanjaraLegend kind="test" />
      </div>
    </Block>
  );
}
