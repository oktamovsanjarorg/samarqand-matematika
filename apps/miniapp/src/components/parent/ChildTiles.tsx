import type { ChildSummary } from "@samarqand/shared";

export type ChildTab = "umumiy" | "natijalar" | "davomat";
type Tile = { label: string; value: string; hint: string; bad?: boolean; tab: ChildTab };

function attendance(s: ChildSummary): Tile {
  const total = s.attendance.length;
  const absent = s.attendance.filter((a) => a.status === "ABSENT").length;
  const base = { label: "Davomat", tab: "davomat" } as const;
  if (!total) return { ...base, value: "Yoʻq", hint: "Hali belgilanmagan" };
  return {
    ...base,
    value: `${Math.round(((total - absent) / total) * 100)}%`,
    hint: absent ? `${absent} marta kelmadi` : "Hammasiga keldi",
    bad: absent >= 3,
  };
}

function tests(s: ChildSummary): Tile {
  const avg = s.averagePercent;
  return {
    label: "Mavzu testlari",
    value: avg === null ? "Yoʻq" : `${avg}%`,
    hint: s.tests ? `${s.tests} ta oʻrtachasi` : "Topshirmagan",
    bad: avg !== null && avg < 50,
    tab: "natijalar",
  };
}

function weekly(s: ChildSummary): Tile {
  const w = s.weekly[0];
  const base = { label: "Haftalik test", tab: "natijalar" } as const;
  if (!w) return { ...base, value: "Yoʻq", hint: "Hali yopilmagan" };
  if (!w.submitted) return { ...base, value: "Yoʻq", hint: "Topshirmagan", bad: true };
  return {
    ...base,
    value: `${w.score}/${w.total}`,
    hint: w.place ? `${w.place}/${w.participants}-oʻrin` : w.title,
  };
}

/** T-303, T-350: farzand holati bir qatorda: har ustun o'z bo'limini ochadi */
export function ChildTiles(p: { s: ChildSummary; open: (t: ChildTab) => void }) {
  return (
    <div className="card grid grid-cols-3 divide-x divide-hint/15 px-0 py-1" data-testid="child-tiles">
      {[attendance(p.s), tests(p.s), weekly(p.s)].map((t) => (
        <button
          key={t.label}
          type="button"
          className="tap flex min-w-0 flex-col items-start px-2.5 py-2.5 text-left"
          onClick={() => p.open(t.tab)}
        >
          <span className="block text-xs font-semibold text-hint">{t.label}</span>
          <span className={`block text-xl font-extrabold tabular-nums ${t.bad ? "text-danger" : ""}`}>
            {t.value}
          </span>
          <span className="block text-xs leading-tight text-hint">{t.hint}</span>
        </button>
      ))}
    </div>
  );
}
