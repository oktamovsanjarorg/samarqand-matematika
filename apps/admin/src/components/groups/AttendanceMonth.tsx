import { ATTENDANCE_STATUSES, type AttendanceMonth } from "@samarqand/shared";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { downloadTable, type ExportFormat } from "../../lib/download";
import { ATTENDANCE_LABELS, tashkentToday } from "../../lib/groups";
import { ExportButton } from "../ExportButton";
import { StudentLink } from "../BackNav";
import { MarkMenu, SHORT, TONE, useMonthMark, type MarkTarget } from "./MarkMenu";

const day = (date: string) => date.slice(8);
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

const CELL = "border-b border-hint/10 px-1.5 py-2 text-center tabular-nums";

type Row = AttendanceMonth["rows"][number];

/**
 * Bitta kun belgisi. Bosilsa shu yerda tahrirlanadi (menyu ochiladi). `from`: avvalgi guruhda qo'yilgan
 * (48-band), u bu guruhda tahrirlanmaydi
 */
function MarkCell(p: { r: Row; date: string; open: boolean; onOpen: (t: MarkTarget) => void }) {
  const s = p.r.marks[p.date];
  const from = p.r.elsewhere?.[p.date];
  const label = s ? ATTENDANCE_LABELS[s] : "Belgi yoʻq";
  return (
    <td
      className={`${CELL} !p-0.5 ${from ? "bg-hint/10 opacity-60" : ""}`}
      data-elsewhere={from ? "1" : undefined}
    >
      <button
        type="button"
        disabled={!!from}
        aria-haspopup="dialog"
        aria-expanded={p.open}
        aria-label={`${p.r.name}, ${human(p.date)}: ${label}${from ? ` — avvalgi guruhda: ${from}` : ""}`}
        title={from ? `${label} — avvalgi guruhda: ${from}` : `${label}. Oʻzgartirish uchun bosing`}
        onClick={(e) =>
          p.onOpen({ userId: p.r.userId, name: p.r.name, date: p.date, status: s, anchor: e.currentTarget })
        }
        className={`flex min-h-9 w-full min-w-8 items-center justify-center rounded-lg font-bold transition-colors enabled:hover:bg-brand/10 enabled:focus-visible:bg-brand/10 disabled:cursor-default ${s ? TONE[s] : "text-hint"} ${p.open ? "bg-brand/15 ring-2 ring-brand" : ""}`}
      >
        {s ? SHORT[s] : "·"}
      </button>
    </td>
  );
}

/** 50-band: kun bosilsa o'sha kunning to'liq varag'i (uy vazifasi, izoh) ochiladi */
function GridHead({ m, groupId }: { m: AttendanceMonth; groupId: string }) {
  return (
    <thead>
      <tr className="text-xs text-hint">
        <th className="sticky left-0 bg-section px-2 py-2 text-left font-semibold">Oʻquvchi</th>
        {m.dates.map((d) => (
          <th key={d} className="px-0.5 py-1 font-semibold">
            <Link
              to={`/attendance?group=${groupId}&sana=${d}`}
              title={`${human(d)} — tuzatish`}
              className="tap inline-flex min-h-9 min-w-7 items-center justify-center rounded-lg text-link underline decoration-dotted"
            >
              {day(d)}
            </Link>
          </th>
        ))}
        {ATTENDANCE_STATUSES.map((s) => (
          <th key={s} className={`px-1.5 py-2 font-semibold ${TONE[s]}`} title={ATTENDANCE_LABELS[s]}>
            {SHORT[s]}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function Grid({ m, groupId }: { m: AttendanceMonth; groupId: string }) {
  const [target, setTarget] = useState<MarkTarget | null>(null);
  const save = useMonthMark(groupId, m.month);
  const close = useCallback(() => setTarget(null), []);
  const isOpen = (r: Row, d: string) => target?.userId === r.userId && target.date === d;
  return (
    <div className="overflow-x-auto" data-testid="attendance-month">
      <table className="w-full text-sm">
        <GridHead m={m} groupId={groupId} />
        <tbody>
          {m.rows.map((r) => (
            <tr key={r.userId} data-testid="month-row">
              <th
                scope="row"
                className="sticky left-0 max-w-40 truncate border-b border-hint/10 bg-section px-2 py-2 text-left font-semibold"
              >
                <StudentLink id={r.userId}>{r.name}</StudentLink>
                {r.left && <span className="block text-xs font-normal text-hint">guruhdan chiqqan</span>}
              </th>
              {m.dates.map((d) => (
                <MarkCell key={d} r={r} date={d} open={isOpen(r, d)} onOpen={setTarget} />
              ))}
              {ATTENDANCE_STATUSES.map((s) => (
                <td key={s} className={`${CELL} bg-hint/5`}>
                  {r.counts[s]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {save.error && (
        <p className="px-2 pt-2 text-sm text-danger" role="alert">
          {save.error.message}
        </p>
      )}
      <p className="px-2 pt-2 text-xs text-hint">
        Katakni bosing — belgini shu yerning oʻzida oʻzgartirasiz. Kun raqami esa oʻsha kunning toʻliq
        varagʻini (uy vazifasi, izoh) ochadi.
      </p>
      {target && (
        <MarkMenu
          target={target}
          onClose={close}
          onPick={(status) => {
            save.mutate({ userId: target.userId, date: target.date, status });
            setTarget(null);
          }}
        />
      )}
      {m.rows.some((r) => r.elsewhere) && (
        <p className="px-2 pt-2 text-xs text-hint">
          Xira katakchalar — oʻquvchining avvalgi guruhidagi davomati (guruh almashganda tarix saqlanadi).
        </p>
      )}
    </div>
  );
}

/**
 * Oylik davomat jadvali va Excel'ga yuklab olish (T-108). T-300: `month` berilsa (statistikada) oy
 * tashqaridan boshqariladi va o'z tanlovi ko'rinmaydi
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
    <section className="card space-y-2" aria-label="Oylik davomat">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">Oylik davomat</h2>
        <div className="flex items-center gap-1">
          {m && m.dates.length > 0 && <ExportButton onExport={(f) => exportCsv(groupName, m, f)} />}
          {!p.month && (
            <input
              type="month"
              value={month}
              max={current}
              onChange={(e) => setMonth(e.target.value)}
              aria-label="Oy"
              className="min-h-11 rounded-xl border border-hint/25 bg-section px-3 text-sm"
            />
          )}
        </div>
      </div>
      {q.isPending && <div className="skeleton h-20" />}
      {q.error && <p className="text-sm text-danger">{q.error.message}</p>}
      {m && m.dates.length === 0 && <p className="text-sm text-hint">Bu oyda davomat belgilanmagan</p>}
      {m && m.dates.length > 0 && (
        <>
          <Grid m={m} groupId={groupId} />
          <p className="text-xs text-hint">
            {ATTENDANCE_STATUSES.map((s) => `${SHORT[s]} ${ATTENDANCE_LABELS[s].toLowerCase()}`).join(" · ")}
          </p>
        </>
      )}
    </section>
  );
}
