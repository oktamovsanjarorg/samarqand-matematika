import type { AttendanceMonth, AttendanceStatus } from "@samarqand/shared";
import { cx } from "@samarqand/ui";
import { useRef, type MouseEvent, type PointerEvent } from "react";
import { ATTENDANCE_LABELS } from "../../lib/groups";
import type { MarkTarget } from "./MarkMenu";

export const human = (date: string) => date.split("-").reverse().slice(0, 2).join(".");
type Row = AttendanceMonth["rows"][number];

/** Belgi: ✔️ keldi, 🕒 kechikdi, ❌ kelmadi (PR #409 chiplari bilan bir xil) */
export const MARK: Record<AttendanceStatus, { mark: string; tone: string; color: string }> = {
  PRESENT: { mark: "✔️", tone: "full", color: "bg-success/10 text-success" },
  LATE: { mark: "🕒", tone: "half", color: "bg-accent/10 text-accent" },
  ABSENT: { mark: "❌", tone: "miss", color: "bg-danger/10 text-danger" },
};
const HOLD_MS = 500;
/** Uzoq bosish (yoki o'ng tugma): menyu ochadi, keyingi click esa holatni aylantirmaydi */
function useLongPress(onLong: (el: HTMLElement) => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const held = useRef(false);
  const stop = () => clearTimeout(timer.current);
  return {
    consumeHeld: () => {
      const was = held.current;
      held.current = false;
      return was;
    },
    handlers: {
      onPointerDown: (e: PointerEvent<HTMLElement>) => {
        held.current = false;
        const el = e.currentTarget;
        stop();
        timer.current = setTimeout(() => {
          held.current = true;
          onLong(el);
        }, HOLD_MS);
      },
      onPointerUp: stop,
      onPointerLeave: stop,
      onPointerCancel: stop,
      onContextMenu: (e: MouseEvent<HTMLElement>) => {
        e.preventDefault();
        stop();
        held.current = true;
        onLong(e.currentTarget);
      },
    },
  };
}

/**
 * Bitta kun belgisi: bir marta bosish holatni aylantiradi (bo'sh → keldi → kelmadi → kechikdi → keldi),
 * uzoq bosish yoki o'ng tugma menyu ochadi (belgini olib tashlash, kun varag'i).
 * `elsewhere` (48-band): avvalgi guruhniki, tahrirlanmaydi
 */
export function MarkCell(p: {
  r: Row;
  date: string;
  open: boolean;
  /** Saqlanmagan o'zgarish: katak ajralib turadi */
  changed?: boolean;
  onCycle: (userId: string, date: string, s: AttendanceStatus | undefined) => void;
  onOpen: (t: MarkTarget) => void;
}) {
  const { r, date: d } = p;
  const s = r.marks[d];
  const from = r.elsewhere?.[d];
  const label = s ? ATTENDANCE_LABELS[s] : "Belgi yoʻq";
  const press = useLongPress((el) =>
    p.onOpen({ userId: r.userId, name: r.name, date: d, status: s, anchor: el }),
  );
  return (
    <td className={cx("border-b border-line p-0.5 text-center", from && "bg-section/60 opacity-60")}>
      <button
        type="button"
        disabled={!!from}
        data-cell={s ? MARK[s].tone : "none"}
        data-changed={p.changed ? "true" : undefined}
        aria-haspopup="dialog"
        aria-expanded={p.open}
        aria-label={`${r.name}, ${human(d)}: ${label}${from ? ` — avvalgi guruhda: ${from}` : ""}`}
        title={`${human(d)}: ${label}. Bosing: almashadi; uzoq bosing: menyu`}
        {...press.handlers}
        onClick={() => {
          if (press.consumeHeld()) return;
          p.onCycle(r.userId, d, s);
        }}
        className={cx(
          "relative grid min-h-10 w-full min-w-10 select-none place-items-center rounded-sm text-base [-webkit-touch-callout:none] focus-visible:outline focus-visible:outline-2 focus-visible:outline-link disabled:cursor-default",
          s ? MARK[s].color : "text-hint",
          p.changed && "ring-2 ring-inset ring-link",
          p.open && "outline outline-2 outline-link",
        )}
      >
        {s ? MARK[s].mark : "·"}
        {p.changed && (
          <span aria-hidden="true" className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-link" />
        )}
      </button>
    </td>
  );
}
