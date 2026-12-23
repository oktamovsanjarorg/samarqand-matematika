import { ATTENDANCE_STATUSES, type AttendanceMonth, type AttendanceStatus } from "@samarqand/shared";
import { AttendanceChipsLegend, cx, useCopy } from "@samarqand/ui";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Copy, X } from "lucide-react";
import { useCallback, useState } from "react";
import { api } from "../../lib/api";
import { shiftMonth } from "../../lib/day-label";
import { downloadTable, type ExportFormat } from "../../lib/download";
import { ATTENDANCE_LABELS, tashkentToday } from "../../lib/groups";
import { StudentLink } from "../BackNav";
import { ExportButton } from "../ExportButton";
import { monthName } from "../today/date";
import { MarkCell, human } from "./MarkCell";
import { MarkMenu, type MarkTarget } from "./MarkMenu";
import { LeaveDialog, MonthSaveBar } from "./MonthSaveBar";
import { nextStatus, useMonthDraft } from "./use-month-draft";
import { useLeaveChoice } from "./use-leave-guard";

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

const TOTAL_HEAD: Record<AttendanceStatus, string> = { PRESENT: "✔️", LATE: "🕒", ABSENT: "❌" };
const STICKY = "sticky left-0 z-10 bg-section";

/** Ota-onaga yuborish uchun matn: "Ali, 12.2026 davomati — keldi: 02.12, 04.12; kelmadi: 06.12" */
export function parentText(r: Row, dates: string[], month: string): string {
  const list = (s: AttendanceStatus) =>
    dates
      .filter((d) => r.marks[d] === s && !r.elsewhere?.[d])
      .map(human)
      .join(", ");
  const parts = ATTENDANCE_STATUSES.map((s) => [s, list(s)] as const)
    .filter(([, l]) => l)
    .map(([s, l]) => `${ATTENDANCE_LABELS[s].toLowerCase()}: ${l}`);
  return `${r.name}, ${month.slice(5)}.${month.slice(0, 4)} davomati — ${parts.join("; ") || "belgi yoʻq"}`;
}

function CopyButton({ name, text }: { name: string; text: string }) {
  const { state, copy } = useCopy();
  const Icon = { idle: Copy, ok: Check, fail: X }[state];
  return (
    <button
      type="button"
      aria-label={`Nusxalash: ${name}`}
      title="Ota-onaga yuborish uchun sanali matnni nusxalash"
      onClick={() => copy(text)}
      className={cx(
        "tap grid h-9 w-9 place-items-center rounded-ctl",
        state === "fail" ? "text-danger" : "text-brand",
      )}
    >
      <Icon size={16} aria-hidden="true" />
      <span className="sr-only" aria-live="polite">
        {state === "ok" && "Nusxalandi"}
        {state === "fail" && "Nusxalanmadi"}
      </span>
    </button>
  );
}

function GridHead({ dates }: { dates: string[] }) {
  return (
    <tr className="text-cap text-hint">
      <th className={cx(STICKY, "px-2 py-2 text-left font-semibold")}>Oʻquvchi</th>
      {dates.map((d) => (
        <th key={d} className="px-0.5 py-1 font-semibold tabular-nums" title={human(d)}>
          {d.slice(8)}
        </th>
      ))}
      {ATTENDANCE_STATUSES.map((s) => (
        <th key={s} className="px-1.5 py-2" title={ATTENDANCE_LABELS[s]}>
          {TOTAL_HEAD[s]}
        </th>
      ))}
      <th className="px-1" />
    </tr>
  );
}

function MonthRow(p: {
  r: Row;
  m: AttendanceMonth;
  isOpen: (r: Row, d: string) => boolean;
  changed: (userId: string, date: string) => boolean;
  onOpen: (t: MarkTarget) => void;
  onCycle: (userId: string, date: string, s: AttendanceStatus | undefined) => void;
}) {
  const { r, m } = p;
  return (
    <tr data-testid="month-row">
      <th
        scope="row"
        className={cx(STICKY, "max-w-32 truncate border-b border-line px-2 py-1 text-left font-semibold")}
      >
        <StudentLink id={r.userId} className="text-text hover:underline">
          {r.name}
        </StudentLink>
        {r.left && <span className="block text-cap font-normal text-hint">guruhdan chiqqan</span>}
      </th>
      {m.dates.map((d) => (
        <MarkCell
          key={d}
          r={r}
          date={d}
          open={p.isOpen(r, d)}
          changed={p.changed(r.userId, d)}
          onOpen={p.onOpen}
          onCycle={p.onCycle}
        />
      ))}
      {ATTENDANCE_STATUSES.map((s) => (
        <td key={s} className="border-b border-line px-1.5 text-center tabular-nums">
          {r.counts[s]}
        </td>
      ))}
      <td className="border-b border-line">
        <CopyButton name={r.name} text={parentText(r, m.dates, m.month)} />
      </td>
    </tr>
  );
}

type Draft = ReturnType<typeof useMonthDraft>;

function Grid({ m, groupId, draft }: { m: AttendanceMonth; groupId: string; draft: Draft }) {
  const [target, setTarget] = useState<MarkTarget | null>(null);
  const cycle = (userId: string, date: string, s: AttendanceStatus | undefined) =>
    draft.mark(userId, date, nextStatus(s));
  const close = useCallback(() => setTarget(null), []);
  const isOpen = (r: Row, d: string) => target?.userId === r.userId && target.date === d;
  return (
    <div data-testid="attendance-month">
      <div className="overflow-x-auto">
        <table className="w-full text-sub">
          <thead>
            <GridHead dates={m.dates} />
          </thead>
          <tbody>
            {m.rows.map((r) => (
              <MonthRow
                key={r.userId}
                r={r}
                m={m}
                isOpen={isOpen}
                changed={draft.changed}
                onOpen={setTarget}
                onCycle={cycle}
              />
            ))}
          </tbody>
        </table>
      </div>
      <div className="pt-2.5">
        <AttendanceChipsLegend />
      </div>
      <p className="pt-2 text-sub text-hint">
        Katakni bosing: holat almashadi (keldi → kelmadi → kechikdi). Oʻzgargan katak belgilanadi va faqat
        pastdagi «Saqlash» bosilganda yoziladi (ota-onaga xabar ham shunda ketadi). Belgini olib tashlash va
        kun varagʻi: katakni uzoq bosing yoki oʻng tugma. Nusxalash tugmasi oʻquvchining sanali davomatini
        ota-onaga yuborish uchun matn qilib oladi.
      </p>
      {m.rows.some((r) => r.elsewhere) && (
        <p className="pt-1 text-cap text-hint">Xira kunlar oʻquvchining avvalgi guruhidagi davomati.</p>
      )}
      {target && (
        <MarkMenu
          target={target}
          groupId={groupId}
          onClose={close}
          onRemove={() => {
            draft.mark(target.userId, target.date, null);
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
  const draft = useMonthDraft(groupId, month, q.data);
  const m = draft.shown;
  const choice = useLeaveChoice(draft);
  return (
    <section className="space-y-2 bg-section px-4 py-3 md:rounded-block" aria-label="Oylik davomat">
      <div className={cx("flex flex-wrap items-center gap-2", p.month ? "justify-end" : "justify-between")}>
        {!p.month && (
          <MonthNav month={month} max={current} onChange={(next) => choice.ask(() => setMonth(next))} />
        )}
        {m && m.dates.length > 0 && <ExportButton onExport={(f) => exportCsv(groupName, m, f)} />}
      </div>
      {q.isPending && <div className="h-20 rounded-lg bg-track" aria-hidden="true" />}
      {q.error && <p className="text-sub text-danger">{q.error.message}</p>}
      {m && m.dates.length === 0 && <p className="text-sub text-hint">Bu oyda davomat belgilanmagan</p>}
      {m && m.dates.length > 0 && <Grid m={m} groupId={groupId} draft={draft} />}
      <MonthSaveBar d={draft} />
      <LeaveDialog d={draft} choice={choice} />
    </section>
  );
}
