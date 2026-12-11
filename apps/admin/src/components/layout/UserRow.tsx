import { ROLE_LABELS } from "@samarqand/shared";
import { LogOut } from "lucide-react";
import type { Session } from "../../lib/session";

/** T-368, T-373: yon panel pastida kim kirgani va chiqish. Yig'ilgan panelda faqat chiqish belgisi */
export function UserRow(p: { session: Session; onLogout: () => void; compact: boolean }) {
  const { firstName, role } = p.session.user;
  return (
    <div
      className={`flex items-center gap-2.5 border-t border-hint/15 pt-2 ${p.compact ? "justify-center" : "pl-1"}`}
    >
      {!p.compact && (
        <>
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-bold text-brand"
          >
            {firstName.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[13px] font-semibold">{firstName}</p>
            <p className="text-xs text-hint">{ROLE_LABELS[role]}</p>
          </div>
        </>
      )}
      <button
        type="button"
        onClick={p.onLogout}
        aria-label="Chiqish"
        title="Chiqish (qayta kirish: botga /admin)"
        className="tap flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-hint hover:bg-hint/10"
      >
        <LogOut size={17} aria-hidden="true" />
      </button>
    </div>
  );
}
