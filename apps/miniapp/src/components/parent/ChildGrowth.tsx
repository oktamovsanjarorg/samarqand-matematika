import type { ChildProgress } from "@samarqand/shared";
import { useState, type ReactNode } from "react";
import { useChildProgress } from "../../lib/parent";
import { EmptyState, ErrorState } from "../states";
import { AllTime } from "./AllTime";
import { ChildDiary } from "./ChildDiary";
import { attendancePercent, hasData, periodTitle, shortLabel, type GrowthUnit } from "./growth";
import { GrowthBars, type Bar } from "./GrowthBars";
import { GrowthHeadline } from "./GrowthDetails";

type View = GrowthUnit | "all";
const UNITS: { id: View; label: string }[] = [
  { id: "week", label: "Haftalik" },
  { id: "month", label: "Oylik" },
  { id: "all", label: "Butun davr" },
];

function Units({ value, onChange }: { value: View; onChange: (u: View) => void }) {
  return (
    <div className="flex gap-1" role="group" aria-label="Davr">
      {UNITS.map((u) => (
        <button
          key={u.id}
          type="button"
          aria-pressed={value === u.id}
          onClick={() => onChange(u.id)}
          className={`min-h-11 rounded-lg px-3 text-sm font-bold ${value === u.id ? "bg-brand-soft text-brand" : "text-hint"}`}
        >
          {u.label}
        </button>
      ))}
    </div>
  );
}

function Periods({ d, unit, head }: { d: ChildProgress; unit: GrowthUnit; head: ReactNode }) {
  const [picked, setPicked] = useState<number | null>(null);
  const periods = unit === "week" ? d.weeks : d.months;
  const last = periods.length - 1;
  const index = picked ?? last;
  const bars = (value: (p: (typeof periods)[number]) => number | null): Bar[] =>
    periods.map((p, i) => ({
      key: p.start,
      label: shortLabel(p, unit),
      title: periodTitle(p, unit, i === last),
      value: value(p),
    }));
  return (
    <>
      <section className="card space-y-4" data-testid="growth-chart">
        {head}
        <GrowthHeadline periods={periods} index={index} unit={unit} onSelect={setPicked} />
        <GrowthBars
          title="Testlar oʻrtachasi"
          height={72}
          bars={bars((p) => p.averagePercent)}
          selected={index}
          onSelect={setPicked}
        />
        <GrowthBars
          title="Davomat"
          height={36}
          bars={bars(attendancePercent)}
          selected={index}
          onSelect={setPicked}
        />
      </section>
      <section className="card space-y-3" data-testid="growth-period">
        <h3 className="text-lg font-extrabold">Kundalik</h3>
        <ChildDiary unit={unit} periods={periods} index={index} d={d} />
      </section>
    </>
  );
}

function Growth({ d }: { d: ChildProgress }) {
  const [view, setView] = useState<View>("week");
  const head = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-lg font-extrabold">Oʻsishi</h3>
      <Units value={view} onChange={setView} />
    </div>
  );
  // key: davr turi almashsa tanlangan ustun joriy davrga qaytadi
  if (view !== "all") return <Periods key={view} d={d} unit={view} head={head} />;
  return (
    <section className="card space-y-4">
      {head}
      <AllTime d={d} />
    </section>
  );
}

/** Farzandning o'sishi (T-350, BR-PA02): joriy, haftalik va oylik natija, davomat va uy vazifasi */
export function ChildGrowth({ studentId }: { studentId: string }) {
  const q = useChildProgress(studentId);
  if (q.isPending) return <div className="skeleton h-64" aria-busy="true" />;
  if (q.isError) return <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />;
  const empty = !hasData(q.data.total) && !q.data.results.length;
  return (
    <div className="space-y-4" data-testid="child-growth">
      {empty ? (
        <EmptyState
          title="Hali yozuv yoʻq"
          hint="Farzandingiz test topshirgach yoki davomati belgilangach, kundaligi va oʻsishi shu yerda chiqadi."
        />
      ) : (
        <Growth d={q.data} />
      )}
    </div>
  );
}
