import { ROLE_LABELS } from "@samarqand/shared";
import { ChevronsUpDown, GraduationCap, LogOut, UsersRound, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Session } from "../../lib/session";
import { useStaffView } from "../../lib/staff-view";

const VIEWS = [
  { view: "STUDENT", label: "Oʻquvchi sifatida", Icon: GraduationCap },
  { view: "PARENT", label: "Ota-ona sifatida", Icon: UsersRound },
] as const;

/** Tashqariga bosilsa yoki Escape bosilsa yopiladi */
function useClose(open: boolean, box: RefObject<HTMLDivElement>, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      box.current?.querySelector("button")?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, box, close]);
}

function Action(p: { label: string; Icon: LucideIcon; onClick: () => void; busy?: boolean }) {
  return (
    <button
      type="button"
      disabled={p.busy}
      onClick={p.onClick}
      className="tap flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium hover:bg-hint/10 disabled:opacity-50"
    >
      <p.Icon size={18} className="shrink-0 text-hint" aria-hidden="true" /> {p.label}
    </button>
  );
}

/**
 * T-371: panel pastidagi ism qatori. Kam kerak bo'ladigan amallar shu yerda yig'ilgan: ilovani o'quvchi yoki
 * ota-ona ko'zi bilan ochish (T-351) va chiqish. Yopiq turganda menyuda joy egallamaydi.
 */
export function AccountMenu(p: { session: Session; onLogout: () => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const view = useStaffView();
  const close = useRef(() => setOpen(false)).current;
  useClose(open, box, close);
  const { firstName, role } = p.session.user;
  return (
    <div ref={box} className="relative border-t border-hint/15 pt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Hisob: ${firstName}`}
        title={p.compact ? firstName : undefined}
        className={`tap flex min-h-12 w-full items-center gap-2.5 rounded-xl text-left hover:bg-hint/10 ${p.compact ? "justify-center" : "px-2"}`}
      >
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-bold text-brand"
        >
          {firstName.slice(0, 1).toUpperCase()}
        </span>
        {!p.compact && (
          <>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-semibold">{firstName}</span>
              <span className="block text-xs text-hint">{ROLE_LABELS[role]}</span>
            </span>
            <ChevronsUpDown size={16} className="shrink-0 text-hint" aria-hidden="true" />
          </>
        )}
      </button>
      {open && (
        <div
          role="group"
          aria-label="Hisob amallari"
          className={`absolute bottom-full z-10 mb-2 rounded-2xl border border-hint/20 bg-section p-1.5 shadow-xl ${p.compact ? "left-0 w-60" : "inset-x-0"}`}
        >
          <p className="px-3 pb-1 pt-1.5 text-xs font-semibold text-hint">Ilovani ochish</p>
          {VIEWS.map((v) => (
            <Action
              key={v.view}
              label={v.label}
              Icon={v.Icon}
              busy={view.isPending}
              onClick={() => view.mutate({ view: v.view })}
            />
          ))}
          <hr className="mx-2 my-1 border-hint/15" />
          <Action label="Chiqish" Icon={LogOut} onClick={p.onLogout} />
        </div>
      )}
    </div>
  );
}
