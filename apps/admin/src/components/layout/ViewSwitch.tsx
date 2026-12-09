import { GraduationCap, UsersRound } from "lucide-react";
import { useStaffView } from "../../lib/staff-view";

const VIEWS = [
  { view: "STUDENT", label: "Oʻquvchi sifatida", Icon: GraduationCap },
  { view: "PARENT", label: "Ota-ona sifatida", Icon: UsersRound },
] as const;

/** T-351: ustoz va yordamchi ilovani o'quvchi yoki ota-ona ko'zi bilan ochadi (yon panel va telefon menyusi) */
export function ViewSwitch({ compact = false }: { compact?: boolean }) {
  const open = useStaffView();
  return (
    <div className="space-y-1" role="group" aria-label="Ilovani ochish">
      {!compact && <p className="px-3 text-xs font-semibold text-hint">Ilovani ochish</p>}
      {VIEWS.map(({ view, label, Icon }) => (
        <button
          key={view}
          type="button"
          disabled={open.isPending}
          onClick={() => open.mutate({ view })}
          aria-label={compact ? label : undefined}
          title={compact ? label : undefined}
          className={`tap flex min-h-11 w-full items-center gap-3 rounded-xl text-sm font-semibold hover:bg-hint/10 disabled:opacity-50 ${compact ? "justify-center" : "px-3"}`}
        >
          <Icon size={18} aria-hidden="true" /> {!compact && label}
        </button>
      ))}
    </div>
  );
}
