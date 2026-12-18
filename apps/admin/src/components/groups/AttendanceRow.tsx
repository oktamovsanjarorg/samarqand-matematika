import {
  ATTENDANCE_STATUSES,
  CAME_STATUSES,
  type AttendanceStatus,
  type HomeworkStatus,
} from "@samarqand/shared";
import { Avatar, cx } from "@samarqand/ui";
import { Check, Clock, X, type LucideIcon } from "lucide-react";
import { useState } from "react";
import type { MarkDraft } from "../../lib/attendance-draft";
import { ATTENDANCE_LABELS } from "../../lib/groups";

const ICON: Record<AttendanceStatus, LucideIcon> = { PRESENT: Check, ABSENT: X, LATE: Clock };
const ON: Record<AttendanceStatus, string> = {
  PRESENT: "bg-success text-white",
  ABSENT: "bg-danger text-white",
  LATE: "bg-accent text-white",
};

/** R-07: uy vazifasi qisqa so'z bilan, ustoz tartibida */
const HOMEWORK: { value: HomeworkStatus; label: string; on: string }[] = [
  { value: "DONE", label: "Qilgan", on: "bg-success/10 text-success ring-1 ring-success/40" },
  { value: "PARTIAL", label: "Chala", on: "bg-accent/10 text-accent ring-1 ring-accent/40" },
  { value: "NOT_DONE", label: "Qilmagan", on: "bg-danger/10 text-danger ring-1 ring-danger/40" },
];

/** Uch belgili tugma: bitta teginish. T-223: ustoz tartibi (keldi, kelmadi, kechikdi) */
function StatusButtons(p: { name: string; value?: AttendanceStatus; onPick: (s: AttendanceStatus) => void }) {
  return (
    <div className="flex shrink-0 gap-1" role="radiogroup" aria-label={p.name}>
      {ATTENDANCE_STATUSES.map((s) => {
        const Icon = ICON[s];
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={p.value === s}
            title={ATTENDANCE_LABELS[s]}
            onClick={() => p.onPick(s)}
            className={cx(
              "tap grid h-10 w-11 place-items-center rounded-[9px]",
              p.value === s ? ON[s] : "bg-soft text-hint",
            )}
          >
            <Icon size={20} strokeWidth={2.4} aria-hidden="true" />
            <span className="sr-only">{ATTENDANCE_LABELS[s]}</span>
          </button>
        );
      })}
    </div>
  );
}

function Homework(p: { name: string; value: HomeworkStatus | null; onPick: (h: HomeworkStatus) => void }) {
  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="radiogroup"
      aria-label={`${p.name}: uy vazifasi`}
    >
      <span className="text-cap text-hint" aria-hidden="true">
        Vazifa
      </span>
      {HOMEWORK.map((h) => (
        <button
          key={h.value}
          type="button"
          role="radio"
          aria-checked={p.value === h.value}
          onClick={() => p.onPick(h.value)}
          className={cx(
            "tap min-h-[30px] rounded-md px-2.5 text-cap",
            p.value === h.value ? h.on : "bg-soft text-hint",
          )}
        >
          {h.label}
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

/** Belgi qo'yilgach: kelganga vazifa, hammaga izoh (maydon faqat bosilganda yoki izoh bo'lsa) */
function MarkExtras(p: { name: string; mark: MarkDraft; onChange: (m: MarkDraft) => void }) {
  const { name, mark, onChange } = p;
  const [noteOpen, setNoteOpen] = useState(false);
  const came = CAME_STATUSES.includes(mark.status);
  const showNote = noteOpen || mark.note !== "";
  return (
    <>
      <div className="flex w-full items-center gap-2 pl-[50px]">
        {came && (
          <Homework
            name={name}
            value={mark.homework}
            onPick={(h) => onChange({ ...mark, homework: mark.homework === h ? null : h })}
          />
        )}
        {!showNote && (
          <button
            type="button"
            className="tap ml-auto min-h-[30px] text-cap text-link"
            onClick={() => setNoteOpen(true)}
          >
            {came ? "Izoh" : "Sababi"}
          </button>
        )}
      </div>
      {showNote && (
        <input
          value={mark.note}
          onChange={(e) => onChange({ ...mark, note: e.target.value })}
          maxLength={200}
          placeholder={came ? "Izoh (ixtiyoriy)" : "Izoh: sababi (ixtiyoriy)"}
          aria-label={`${name}: izoh`}
          className="ml-[50px] min-h-10 w-[calc(100%-50px)] rounded-ctl border border-field bg-section px-3 text-base outline-none focus:border-2 focus:border-link"
        />
      )}
    </>
  );
}

/**
 * Davomat qatori (R-07, panel-04): ism va uch belgili tugma bir qatorda; kelganda ostida vazifa va "Izoh".
 * Izoh maydoni faqat bosilganda (yoki izoh yozilgan bo'lsa) ochiladi: 24 kishilik guruhda sahifa qisqa qoladi.
 * T-219, T-223: kelmaganga izoh (sababi). T-243: tanlangan holatni qayta bosish belgini olib tashlaydi (null)
 */
export function AttendanceRow(p: {
  id: string;
  name: string;
  /** T-245: "Guruhdan chiqqan" yoki "Keyin qo'shilgan" */
  tag?: string;
  mark?: MarkDraft;
  onChange: (m: MarkDraft | null) => void;
}) {
  const { name, mark, onChange } = p;
  return (
    <li
      className="relative flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 before:absolute before:left-[62px] before:right-0 before:top-0 before:h-px before:bg-line before:content-[''] first:before:hidden"
      data-testid="attendance-row"
    >
      <Avatar id={p.id} name={name} />
      <span className="min-w-0 flex-1 font-[550] leading-snug">
        {name}
        {p.tag && <span className="block text-cap font-normal text-hint">{p.tag}</span>}
      </span>
      <StatusButtons
        name={name}
        value={mark?.status}
        onPick={(s) => onChange(s === mark?.status ? null : withStatus(mark, s))}
      />
      {mark && <MarkExtras name={name} mark={mark} onChange={onChange} />}
    </li>
  );
}
