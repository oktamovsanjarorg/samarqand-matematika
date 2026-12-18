import { attendanceNotifies, type AttendanceStatus } from "@samarqand/shared";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { tashkentToday } from "../../lib/groups";

export interface MarkTarget {
  userId: string;
  name: string;
  date: string;
  status?: AttendanceStatus;
  /** Bosilgan katak: menyu shu katak yonida ochiladi */
  anchor: HTMLElement;
}

const WIDTH = 256;
const GAP = 6;

/** Menyu katak ostida (joy bo'lmasa ustida), ekran chetidan chiqmaydi */
function usePlace(anchor: HTMLElement) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: -9999, left: 0 });
  useLayoutEffect(() => {
    const a = anchor.getBoundingClientRect();
    const h = ref.current?.offsetHeight ?? 0;
    const below = a.bottom + GAP + h <= window.innerHeight;
    const left = Math.min(Math.max(8, a.left + a.width / 2 - WIDTH / 2), window.innerWidth - WIDTH - 8);
    setPos({ top: below ? a.bottom + GAP : Math.max(8, a.top - GAP - h), left });
  }, [anchor]);
  return { ref, pos };
}

/** Tashqariga bosilsa, Esc yoki sahifa surilsa menyu yopiladi */
function useDismiss(ref: RefObject<HTMLElement | null>, anchor: HTMLElement, onClose: () => void) {
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !anchor.contains(t)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      onClose();
      anchor.focus();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
    };
  }, [ref, anchor, onClose]);
}

const human = (date: string) => date.split("-").reverse().slice(0, 2).join(".");

/** Katakni uzoq bosish yoki o'ng tugma: belgini olib tashlash va kun varag'i. Oddiy bosish holatni aylantiradi */
export function MarkMenu(p: {
  target: MarkTarget;
  groupId: string;
  onRemove: () => void;
  onClose: () => void;
}) {
  const { target } = p;
  const { ref, pos } = usePlace(target.anchor);
  useDismiss(ref, target.anchor, p.onClose);
  const notifies = attendanceNotifies(target.date, tashkentToday());
  useEffect(() => ref.current?.querySelector<HTMLButtonElement>("button")?.focus(), [ref]);
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`${target.name}, ${human(target.date)}`}
      data-testid="mark-menu"
      style={{ top: pos.top, left: pos.left, width: WIDTH }}
      className="fixed z-50 space-y-2 rounded-2xl border border-hint/20 bg-section p-2 shadow-xl"
    >
      <div className="flex items-center gap-2 px-1">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">
          {target.name} <span className="font-normal text-hint">· {human(target.date)}</span>
        </p>
        <button
          type="button"
          onClick={p.onClose}
          aria-label="Yopish"
          className="tap rounded-lg p-1 text-hint"
        >
          <X size={16} aria-hidden />
        </button>
      </div>
      {target.status && (
        <button
          type="button"
          onClick={p.onRemove}
          className="tap min-h-9 w-full rounded-xl text-sm font-semibold text-hint hover:bg-hint/10"
        >
          Belgini olib tashlash
        </button>
      )}
      <p className="px-1 text-xs text-hint">
        {notifies ? "Oʻquvchi va ota-onasiga xabar boradi" : "Eski sana: xabar yuborilmaydi"}
      </p>
      {/* 50-band: uy vazifasi va izoh kun varag'ida */}
      <Link
        to={`/groups/${p.groupId}?sana=${target.date}`}
        className="tap flex min-h-10 items-center justify-center rounded-xl text-sm font-semibold text-link"
      >
        Kun varagʻini ochish
      </Link>
    </div>
  );
}
