import type { ChildPeriod } from "@samarqand/shared";
import { ChevronLeft, ChevronRight, Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { changeOf, periodTitle, type GrowthUnit } from "./growth";

interface Props {
  periods: ChildPeriod[];
  index: number;
  unit: GrowthUnit;
}

/** Oldingi natijasi bor davrga nisbatan: oshdi, tushdi yoki o'zgarmadi */
function Change(p: Props) {
  const c = changeOf(p.periods, p.index);
  if (!c) return null;
  const now = c.was + c.diff;
  const view =
    c.diff > 0
      ? { Icon: TrendingUp, tone: "text-success", text: `${c.was}% dan ${now}% ga oshdi` }
      : c.diff < 0
        ? { Icon: TrendingDown, tone: "text-danger", text: `${c.was}% dan ${now}% ga tushdi` }
        : { Icon: Minus, tone: "text-hint", text: "Oʻzgarmadi" };
  return (
    <div className="min-w-0 text-sm leading-snug" data-testid="growth-change">
      <p className={`flex items-center gap-1.5 font-bold ${view.tone}`}>
        <view.Icon size={18} className="shrink-0" aria-hidden /> {view.text}
      </p>
      <p className="text-xs text-hint">{periodTitle(c.before, p.unit, false)} bilan solishtirganda</p>
    </div>
  );
}

function Step(p: { Icon: LucideIcon; label: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={p.label}
      disabled={p.disabled}
      onClick={p.onClick}
      className="tap grid h-11 w-11 shrink-0 place-items-center rounded-xl text-brand disabled:opacity-30"
    >
      <p.Icon size={22} aria-hidden />
    </button>
  );
}

/** Davr nomi, oldingi/keyingi davr tugmalari, o'rtacha natija va farqi */
export function GrowthHeadline(p: Props & { onSelect: (i: number) => void }) {
  const period = p.periods[p.index];
  if (!period) return null;
  const last = p.periods.length - 1;
  const name = p.unit === "week" ? "hafta" : "oy";
  return (
    <div data-testid="growth-headline">
      <div className="-mx-2 flex items-center">
        <Step
          Icon={ChevronLeft}
          label={`Oldingi ${name}`}
          disabled={p.index === 0}
          onClick={() => p.onSelect(p.index - 1)}
        />
        <p className="min-w-0 flex-1 text-center font-bold" aria-live="polite">
          {periodTitle(period, p.unit, p.index === last)}
        </p>
        <Step
          Icon={ChevronRight}
          label={`Keyingi ${name}`}
          disabled={p.index === last}
          onClick={() => p.onSelect(p.index + 1)}
        />
      </div>
      <div className="flex min-h-12 items-center gap-4">
        {period.averagePercent === null ? (
          <p className="text-sm text-hint">Bu davrda test natijasi yoʻq</p>
        ) : (
          <>
            <p className="text-4xl font-extrabold tabular-nums">{period.averagePercent}%</p>
            <Change periods={p.periods} index={p.index} unit={p.unit} />
          </>
        )}
      </div>
    </div>
  );
}
