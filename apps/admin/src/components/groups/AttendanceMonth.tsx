import { ATTENDANCE_STATUSES, type AttendanceMonth, type AttendanceStatus } from "@samarqand/shared";
import { Panjara, PanjaraLegend, cx, type PanjaraCell } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useState } from "react";
import { api } from "../../lib/api";
import { shiftMonth } from "../../lib/day-label";
import { downloadTable, type ExportFormat } from "../../lib/download";
import { ATTENDANCE_LABELS, tashkentToday } from "../../lib/groups";
import { StudentLink } from "../BackNav";
import { ExportButton } from "../ExportButton";
import { monthName } from "../today/date";
import { MarkMenu, useMonthMark, type MarkTarget } from "./MarkMenu";

const human = (date: string) => date.split("-").reverse().slice(0, 2).join(".");

function exportCsv(groupName: string, m: AttendanceMonth, format: ExportFormat) {
  downloadTable(format, `${groupName} davomat ${m.month}`, [
    ["Oʻquvchi", ...m.dates.map(human), ...ATTENDANCE_STATUSES.map((s) => ATTENDANCE_LABELS[s])],
    ...m.rows.map((r) => [
      r.left ? `${r.name} (guruhdan chiqqan)` : r.name,
      ...m.dates.map((d) => {
        const s = r.marks[d];
        const from = r.elsewhere?.[d];
        return s ? `${ATTENDANCE_LABELS[s]}${from ? ` (${from})` : ""}` : null;
      }),
      ...ATTENDANCE_STATUSES.map((s) => r.counts[s]),
    ]),
  ]);
}

type Row = AttendanceMonth["rows"][number];

/** DESIGN.md: to'la keldi, yarim kechikdi, bo'sh-qizil kelmadi, kulrang belgilanmagan */
const CELL: Record<AttendanceStatus, PanjaraCell> = { PRESENT: "full", LATE: "half", ABSENT: "miss" };
const SIDE = 22;
/** Panjara qadami (packages/ui: side/2 + 2.2) va chetdan boshlanishi */
const STEP = SIDE / 2 + 2.2;

/** Kelgan (kechikkan ham) kunlar ulushi; belgisi yo'q bo'lsa null */
export function cameShare(r: Row): number | null {
  const total = ATTENDANCE_STATUSES.reduce((s, x) => s + r.counts[x], 0);
  return total ? Math.round(((r.counts.PRESENT + r.counts.LATE) / total) * 100) : null;
}

/** Uchburchak ustidagi ko'rinmas tugma: o'z uchburchagi kengligida (qo'shnisi bilan ustma-ust tushmaydi) */
function CellButton(p: { r: Row; date: string; i: number; open: boolean; onOpen: (t: MarkTarget) => void }) {
  const { r, date: d } = p;
  const s = r.marks[d];
  const from = r.elsewhere?.[d];
  const label = s ? ATTENDANCE_LABELS[s] : "Belgi yoʻq";
  return (
    <button
      type="button"
      disabled={!!from}
      data-cell={s ? CELL[s] : "none"}
      aria-haspopup="dialog"
      aria-expanded={p.open}
      aria-label={`${r.name}, ${human(d)}: ${label}${from ? ` — avvalgi guruhda: ${from}` : ""}`}
      title={`${human(d)}: ${label}`}
      onClick={(e) =>
        p.onOpen({ userId: r.userId, name: r.name, date: d, status: s, anchor: e.currentTarget })
      }
      style={{ left: 1.5 + p.i * STEP + SIDE / 2 - STEP / 2, width: STEP }}
      className={cx(
        "absolute inset-y-0 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-link disabled:cursor-default",
        from && "bg-section/60",
        p.open && "outline outline-2 outline-link",
      )}
    />
  );
}

/**
 * O'quvchi qatori: ism, panjara (har uchburchak bitta dars) va foiz. Uchburchak ustida ko'rinmas tugma:
 * bosilsa shu yerda tahrirlanadi. `elsewhere` (48-band): avvalgi guruhda qo'yilgan, bu yerda tahrirlanmaydi
 */
function MonthRow(p: {
  r: Row;
  dates: string[];
  target: MarkTarget | null;
  onOpen: (t: MarkTarget) => void;
}) {
  const { r, dates } = p;
  const pct = cameShare(r);
  return (
    <li
      data-testid="month-row"
      className="flex min-h-11 items-center gap-3 border-b border-line py-1 last:border-0"
    >
      <span className="w-28 shrink-0 truncate text-sub font-semibold">
        <StudentLink id={r.userId} className="text-text hover:underline">
          {r.name}
        </StudentLink>
        {r.left && <span className="block text-cap font-normal text-hint">guruhdan chiqqan</span>}
      </span>
      <span className="relative min-w-0 flex-1 overflow-x-auto">
        <span className="relative block w-fit">
          <span aria-hidden="true">
            <Panjara
              cells={dates.map((d) => (r.marks[d] ? CELL[r.marks[d]] : "none"))}
              label=""
              side={SIDE}
            />
          </span>
          {dates.map((d, i) => (
            <CellButton
              key={d}
              r={r}
              date={d}
              i={i}
              open={p.target?.userId === r.userId && p.target.date === d}
              onOpen={p.onOpen}
            />
          ))}
        </span>
      </span>
      <b className="w-10 shrink-0 text-right text-sub tabular-nums">{pct === null ? "—" : `${pct}%`}</b>
    </li>
  );
}

function Grid({ m, groupId }: { m: AttendanceMonth; groupId: string }) {
  const [target, setTarget] = useState<MarkTarget | null>(null);
  const save = useMonthMark(groupId, m.month);
  const close = useCallback(() => setTarget(null), []);
  return (
    <div data-testid="attendance-month">
      <ul>
        {m.rows.map((r) => (
          <MonthRow key={r.userId} r={r} dates={m.dates} target={target} onOpen={setTarget} />
        ))}
      </ul>
      {save.error && (
        <p className="pt-2 text-sub text-danger" role="alert">
          {save.error.message}
        </p>
      )}
      <div className="pt-2.5">
        <PanjaraLegend kind="attendance" />
      </div>
      <p className="pt-2 text-sub text-hint">Uchburchakni bosing: shu kunni joyida tuzatasiz.</p>
      {m.rows.some((r) => r.elsewhere) && (
        <p className="pt-1 text-cap text-hint">Xira kunlar oʻquvchining avvalgi guruhidagi davomati.</p>
      )}
      {target && (
        <MarkMenu
          target={target}
          groupId={groupId}
          onClose={close}
          onPick={(status) => {
            save.mutate({ userId: target.userId, date: target.date, status });
            setTarget(null);
          }}
        />
      )}
    </div>
  );
}

function MonthNav(p: { month: string; max: string; onChange: (m: string) => void }) {
  const arrow = "tap grid h-11 w-11 place-items-center rounded-ctl text-brand disabled:opacity-30";
  return (
    <span className="flex items-center gap-1">
      <button
        type="button"
        aria-label="Oldingi oy"
        className={arrow}
        onClick={() => p.onChange(shiftMonth(p.month, -1))}
      >
        <ChevronLeft size={22} aria-hidden="true" />
      </button>
      <b aria-live="polite">
        {monthName(p.month)} {p.month.slice(0, 4)}
      </b>
      <button
        type="button"
        aria-label="Keyingi oy"
        className={arrow}
        disabled={p.month >= p.max}
        onClick={() => p.onChange(shiftMonth(p.month, 1))}
      >
        <ChevronRight size={22} aria-hidden="true" />
      </button>
    </span>
  );
}

/**
 * Oylik davomat (T-108, R-07 panel-05): har o'quvchiga panjara va foiz, Excel'ga yuklab olish.
 * T-300: `month` berilsa (statistikada) oy tashqaridan boshqariladi va o'z tanlovi ko'rinmaydi
 */
export function AttendanceMonthReport(p: { groupId: string; groupName: string; month?: string }) {
  const { groupId, groupName } = p;
  const current = tashkentToday().slice(0, 7);
  const [own, setMonth] = useState(current);
  const month = p.month ?? own;
  const q = useQuery({
    queryKey: ["attendance-month", groupId, month],
    queryFn: () => api.get<AttendanceMonth>(`/admin/groups/${groupId}/attendance/month?month=${month}`),
    enabled: /^\d{4}-\d{2}$/.test(month),
  });
  const m = q.data;
  return (
    <section className="space-y-2 bg-section px-4 py-3 md:rounded-block" aria-label="Oylik davomat">
      <div className={cx("flex flex-wrap items-center gap-2", p.month ? "justify-end" : "justify-between")}>
        {!p.month && <MonthNav month={month} max={current} onChange={setMonth} />}
        {m && m.dates.length > 0 && <ExportButton onExport={(f) => exportCsv(groupName, m, f)} />}
      </div>
      {q.isPending && <div className="h-20 rounded-lg bg-track" aria-hidden="true" />}
      {q.error && <p className="text-sub text-danger">{q.error.message}</p>}
      {m && m.dates.length === 0 && <p className="text-sub text-hint">Bu oyda davomat belgilanmagan</p>}
      {m && m.dates.length > 0 && <Grid m={m} groupId={groupId} />}
    </section>
  );
}
