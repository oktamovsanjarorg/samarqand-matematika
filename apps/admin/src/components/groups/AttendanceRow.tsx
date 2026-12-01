import {
  ATTENDANCE_STATUSES,
  CAME_STATUSES,
  HOMEWORK_LABELS,
  HOMEWORK_STATUSES,
  type AttendanceStatus,
  type HomeworkStatus,
} from "@samarqand/shared";
import { ATTENDANCE_LABELS } from "../../lib/groups";

/** Bitta o'quvchining belgisi: holat, uy vazifasi (faqat kelganda) va izoh (T-219) */
export interface MarkDraft {
  status: AttendanceStatus;
  homework: HomeworkStatus | null;
  note: string;
}

const TONE: Record<AttendanceStatus, string> = {
  PRESENT: "bg-success text-white",
  LATE: "bg-accent text-white",
  ABSENT: "bg-danger text-white",
  EXCUSED: "bg-brand text-white",
};
const HOMEWORK_TONE: Record<HomeworkStatus, string> = {
  DONE: "bg-success text-white",
  NOT_DONE: "bg-danger text-white",
  PARTIAL: "bg-accent text-white",
};
const OFF = "bg-hint/10 text-hint";

function Choice<T extends string>(p: {
  label: string;
  options: readonly T[];
  labels: Record<T, string>;
  tone: Record<T, string>;
  value: T | null | undefined;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={p.label}>
      {p.options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={p.value === o}
          onClick={() => p.onChange(o)}
          className={`min-h-9 rounded-lg px-2 text-xs font-semibold ${p.value === o ? p.tone[o] : OFF}`}
        >
          {p.labels[o]}
        </button>
      ))}
    </div>
  );
}

/** Holat o'zgarsa: kelmaganda uy vazifasi tushib qoladi, izoh saqlanadi */
const withStatus = (m: MarkDraft | undefined, status: AttendanceStatus): MarkDraft => ({
  status,
  homework: CAME_STATUSES.includes(status) ? (m?.homework ?? null) : null,
  note: m?.note ?? "",
});

/** Davomat qatori (T-219): keldi/kechikdi → uy vazifasi va izoh; kelmadi/sababli → izoh */
export function AttendanceRow(p: { name: string; mark?: MarkDraft; onChange: (m: MarkDraft) => void }) {
  const { name, mark, onChange } = p;
  const came = !!mark && CAME_STATUSES.includes(mark.status);
  return (
    <li className="space-y-2 py-3" data-testid="attendance-row">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold">{name}</span>
        <Choice
          label={name}
          options={ATTENDANCE_STATUSES}
          labels={ATTENDANCE_LABELS}
          tone={TONE}
          value={mark?.status}
          onChange={(s) => onChange(withStatus(mark, s))}
        />
      </div>
      {mark && came && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-hint">Uy vazifasi:</span>
          <Choice
            label={`${name}: uy vazifasi`}
            options={HOMEWORK_STATUSES}
            labels={HOMEWORK_LABELS}
            tone={HOMEWORK_TONE}
            value={mark.homework}
            onChange={(h) => onChange({ ...mark, homework: mark.homework === h ? null : h })}
          />
        </div>
      )}
      {mark && (
        <input
          value={mark.note}
          onChange={(e) => onChange({ ...mark, note: e.target.value })}
          maxLength={200}
          placeholder={came ? "Izoh (ixtiyoriy)" : "Izoh: sababi (ixtiyoriy)"}
          aria-label={`${name}: izoh`}
          className="min-h-10 w-full rounded-xl border border-hint/25 bg-section px-3 text-sm"
        />
      )}
    </li>
  );
}
