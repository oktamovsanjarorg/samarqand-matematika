import type { ChildSummary } from "@samarqand/shared";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { formatStamp } from "../../lib/time";

export type ChildTab = "umumiy" | "natijalar" | "davomat";
type Tone = "good" | "warn" | "bad" | "none";
const TONE: Record<Tone, string> = {
  good: "text-success",
  warn: "text-accent",
  bad: "text-danger",
  none: "text-hint",
};
type Tile = { label: string; value: string; hint: string; tone: Tone; tab?: ChildTab; to?: string };

const DAY_MS = 86_400_000;

function attendance(s: ChildSummary): Tile {
  const total = s.attendance.length;
  const absent = s.attendance.filter((a) => a.status === "ABSENT").length;
  if (!total)
    return { label: "Davomat", value: "—", hint: "Hali belgilanmagan", tone: "none", tab: "davomat" };
  return {
    label: "Davomat",
    value: `${Math.round(((total - absent) / total) * 100)}%`,
    hint: absent ? `${absent} marta kelmadi` : "Hammasiga keldi",
    tone: absent >= 3 ? "bad" : absent ? "warn" : "good",
    tab: "davomat",
  };
}

function tests(s: ChildSummary): Tile {
  const avg = s.averagePercent;
  return {
    label: "Oʻrtacha ball",
    value: avg === null ? "—" : `${avg}%`,
    hint: `${s.tests} ta mavzu testi`,
    tone: avg === null ? "none" : avg >= 70 ? "good" : avg >= 50 ? "warn" : "bad",
    tab: "natijalar",
  };
}

function weekly(s: ChildSummary): Tile {
  const w = s.weekly[0];
  if (!w)
    return { label: "Haftalik test", value: "—", hint: "Hali yopilmagan", tone: "none", tab: "natijalar" };
  if (!w.submitted)
    return { label: "Haftalik test", value: "Yoʻq", hint: "Topshirmagan", tone: "bad", tab: "natijalar" };
  return {
    label: "Haftalik test",
    value: `${w.score}/${w.total}`,
    hint: w.place ? `${w.place}/${w.participants}-oʻrin` : w.title,
    tone: w.total && w.score / w.total >= 0.7 ? "good" : "warn",
    tab: "natijalar",
  };
}

function subscription(s: ChildSummary, studentId: string): Tile {
  const to = `/children/${studentId}/billing`;
  const until = s.access.paidUntil;
  if (!until) return { label: "Obuna", value: "Yoʻq", hint: "Toʻlash", tone: "bad", to };
  const left = Math.max(0, Math.ceil((Date.parse(until) - Date.now()) / DAY_MS));
  return {
    label: "Obuna",
    value: `${left} kun`,
    hint: `${formatStamp(until).split(",")[0]} gacha`,
    tone: left <= 3 ? "warn" : "good",
    to,
  };
}

function Body({ t }: { t: Tile }) {
  return (
    <>
      <span className="flex items-center justify-between text-xs font-bold text-hint">
        {t.label} <ChevronRight size={14} aria-hidden="true" />
      </span>
      <span className={`mt-0.5 block text-xl font-extrabold tabular-nums ${TONE[t.tone]}`}>{t.value}</span>
      <span className="block truncate text-[11px] text-hint">{t.hint}</span>
    </>
  );
}

const TILE = "tap block min-w-0 rounded-2xl bg-surface p-3 text-left";

/** T-303: farzand holati bir qarashda: har katak o'z bo'limini (yoki to'lov sahifasini) ochadi */
export function ChildTiles(p: { s: ChildSummary; studentId: string; open: (t: ChildTab) => void }) {
  const tiles = [attendance(p.s), tests(p.s), weekly(p.s), subscription(p.s, p.studentId)];
  return (
    <div className="grid grid-cols-2 gap-2" data-testid="child-tiles">
      {tiles.map((t) =>
        t.to ? (
          <Link key={t.label} to={t.to} className={TILE}>
            <Body t={t} />
          </Link>
        ) : (
          <button key={t.label} type="button" className={TILE} onClick={() => t.tab && p.open(t.tab)}>
            <Body t={t} />
          </button>
        ),
      )}
    </div>
  );
}
