import { BookOpen, Bot, CalendarCheck, ClipboardList, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { useQuickList } from "../../lib/quick";
import { useAuth } from "../../store/auth";

function Action(p: { to: string; label: string; Icon: LucideIcon; badge?: number; testId?: string }) {
  return (
    <Link
      to={p.to}
      className="tap relative flex flex-col items-center gap-1.5 rounded-card border border-hint/15 bg-section px-1 py-3 text-center"
      data-testid={p.testId}
    >
      <span className="grid h-10 w-10 place-items-center rounded-full bg-brand/10 text-brand">
        <p.Icon size={20} aria-hidden />
      </span>
      <span className="text-xs font-bold leading-tight">{p.label}</span>
      {!!p.badge && (
        <span className="absolute right-2 top-2 grid h-5 min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] font-bold text-section">
          {p.badge}
        </span>
      )}
    </Link>
  );
}

/** Tezkor bo'limlar: Testlar, Darslar, Haftalik, AI yordamchi (T-344) */
export function QuickActions() {
  const open = (useQuickList().data ?? []).filter((t) => t.window === "open" && !t.attempt?.submitted).length;
  const student = useAuth((s) => s.user?.role === "STUDENT");
  return (
    <section aria-label="Boʻlimlar" className="grid grid-cols-4 gap-2">
      <Action to="/quick" label="Testlar" Icon={ClipboardList} badge={open} />
      <Action to="/lessons" label="Darslar" Icon={BookOpen} />
      <Action to="/weekly" label="Haftalik" Icon={CalendarCheck} />
      {student && <Action to="/tutor" label="AI yordamchi" Icon={Bot} testId="tutor-home" />}
    </section>
  );
}
