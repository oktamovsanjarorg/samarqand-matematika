import type { AuthResponse, ViewRole } from "@samarqand/shared";
import { useMutation } from "@tanstack/react-query";
import { post } from "../lib/api";
import { adminHomeUrl } from "../lib/staff";
import { endView, startView } from "../lib/view";
import { useAuth } from "../store/auth";

const NAMES: Record<ViewRole, string> = { STUDENT: "Oʻquvchi", PARENT: "Ota-ona" };
const BUTTON = "tap min-h-11 shrink-0 px-2 text-sm font-bold text-link";

/** T-351: xodim boshqa rol ko'rinishida ekanini doim ko'rib turadi va bir bosishda almashtiradi */
export function StaffViewBar() {
  const user = useAuth((s) => s.user);
  const other: ViewRole = user?.role === "PARENT" ? "STUDENT" : "PARENT";
  const open = useMutation({
    mutationFn: () => post<AuthResponse>("/auth/view", { view: other }),
    onSuccess: (auth) => startView(auth.token),
  });
  if (!user?.staffView) return null;
  return (
    <div
      className="flex shrink-0 items-center border-b border-hint/15 bg-section pl-4 pr-2"
      data-testid="staff-view"
    >
      <p className="min-w-0 flex-1 text-sm leading-tight" aria-live="polite">
        {open.isError ? (
          <span className="text-danger">{open.error.message}</span>
        ) : (
          <>
            <span className="block text-xs text-hint">Koʻrinish</span>
            <span className="font-bold">{NAMES[other === "PARENT" ? "STUDENT" : "PARENT"]}</span>
          </>
        )}
      </p>
      <button type="button" className={BUTTON} disabled={open.isPending} onClick={() => open.mutate()}>
        {NAMES[other]}
      </button>
      <button
        type="button"
        className={BUTTON}
        onClick={() => {
          endView();
          window.location.assign(adminHomeUrl());
        }}
      >
        Admin panel
      </button>
    </div>
  );
}
