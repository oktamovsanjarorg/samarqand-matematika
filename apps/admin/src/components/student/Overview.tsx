import type { AdminStudentCard } from "@samarqand/shared";
import { ChevronRight } from "lucide-react";
import { daysLeft, formatDate } from "../../lib/labels";
import { StatusSection, StudySection } from "../students/CardSections";

export type StudentTab = "overview" | "results" | "attendance" | "billing" | "parents" | "settings";
type Tone = "good" | "warn" | "bad" | "none";
const TONE: Record<Tone, string> = {
  good: "text-success",
  warn: "text-accent",
  bad: "text-danger",
  none: "text-hint",
};
type Tile = { label: string; value: string; hint: string; tone: Tone; tab: StudentTab };

function attendanceTile(c: AdminStudentCard): Tile {
  const a = c.student.attendance30;
  if (!a.total)
    return { label: "Davomat (30 kun)", value: "—", hint: "Belgilanmagan", tone: "none", tab: "attendance" };
  return {
    label: "Davomat (30 kun)",
    value: `${Math.round((a.present / a.total) * 100)}%`,
    hint: a.absent ? `${a.absent} marta kelmagan` : "Hammasiga kelgan",
    tone: a.absent >= 3 ? "bad" : a.absent ? "warn" : "good",
    tab: "attendance",
  };
}

function testsTile(c: AdminStudentCard): Tile {
  const avg = c.stats.averagePercent;
  return {
    label: "Mavzu testlari",
    value: avg === null ? "—" : `${avg}%`,
    hint: `${c.stats.tests} ta test`,
    tone: avg === null ? "none" : avg >= 70 ? "good" : avg >= 50 ? "warn" : "bad",
    tab: "results",
  };
}

function billingTile(c: AdminStudentCard): Tile {
  const mode = c.student.accessMode;
  if (mode === "FREE")
    return { label: "Obuna", value: "Bepul", hint: "Ustoz ochgan", tone: "good", tab: "billing" };
  if (!c.paidUntil)
    return { label: "Obuna", value: "Yoʻq", hint: "Toʻlov qilinmagan", tone: "bad", tab: "billing" };
  const left = daysLeft(c.paidUntil);
  return {
    label: "Obuna",
    value: `${left} kun`,
    hint: `${formatDate(c.paidUntil).slice(0, 10)} gacha`,
    tone: left <= 7 ? "warn" : "good",
    tab: "billing",
  };
}

function parentsTile(c: AdminStudentCard): Tile {
  const p = c.school.parents;
  return {
    label: "Ota-ona",
    value: p.approved ? `${p.approved} ta` : "Yoʻq",
    hint: p.pending
      ? `${p.pending} ta tasdiq kutmoqda`
      : p.approved
        ? "Xabarlar boradi"
        : "Havolani yuboring",
    tone: p.pending ? "warn" : p.approved ? "good" : "bad",
    tab: "parents",
  };
}

/** Botga kirmagan (ustoz qo'lda kiritgan) o'quvchi: qanday bog'lanishi */
function ConnectNote({ c }: { c: AdminStudentCard }) {
  if (c.student.linked) return null;
  return (
    <section className="card space-y-1 border border-accent/30 bg-accent/5" data-testid="connect-note">
      <h2 className="font-bold">Oʻquvchi hali botga kirmagan</h2>
      <p className="text-sm">
        Davomat va toʻlovlarni hozirdan belgilayverishingiz mumkin. U botga kirib telefon raqamini ulashsa (
        {c.student.phone ?? "raqam kiritilmagan"}), hisobi shu yozuvga bogʻlanadi.
      </p>
    </section>
  );
}

/**
 * Umumiy (T-299): bir qarashda holat. Har katak o'z bo'limini ochadi; ostida kirish holati va mavzu testlari
 */
export function StudentOverview({ c, open }: { c: AdminStudentCard; open: (t: StudentTab) => void }) {
  const tiles = [attendanceTile(c), testsTile(c), billingTile(c), parentsTile(c)];
  return (
    <div className="space-y-4">
      <ConnectNote c={c} />
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4" data-testid="overview-tiles">
        {tiles.map((t) => (
          <button
            key={t.label}
            type="button"
            onClick={() => open(t.tab)}
            className="tap card min-w-0 p-3 text-left hover:ring-1 hover:ring-brand/30"
          >
            <span className="flex items-center justify-between text-xs font-bold text-hint">
              {t.label} <ChevronRight size={14} aria-hidden="true" />
            </span>
            <span className={`mt-1 block text-xl font-extrabold tabular-nums ${TONE[t.tone]}`}>
              {t.value}
            </span>
            <span className="block truncate text-[11px] text-hint" title={t.hint}>
              {t.hint}
            </span>
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <StatusSection c={c} />
        <StudySection c={c} />
      </div>
    </div>
  );
}
