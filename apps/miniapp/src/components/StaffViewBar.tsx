import type { ViewRole } from "@samarqand/shared";
import { useNavigate } from "react-router-dom";
import { adminHomeUrl } from "../lib/staff";
import { useSwitchView } from "../lib/staff-view";
import { endView } from "../lib/view";
import { useAuth } from "../store/auth";

const VIEWS: { view: ViewRole; label: string }[] = [
  { view: "STUDENT", label: "Oʻquvchi" },
  { view: "PARENT", label: "Ota-ona" },
];

function Choice(p: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={p.on}
      onClick={p.onClick}
      className={`tap h-8 rounded-full px-3.5 text-xs font-semibold ${p.on ? "bg-section text-brand shadow-sm" : "text-hint"}`}
    >
      {p.label}
    </button>
  );
}

/** Ustoz o'quvchi ilovasini aynan o'quvchidek ko'rmoqda: doimiy tasma, o'zgartirib bo'lmaydi */
function ReadOnlyBanner({ name }: { name: string }) {
  return (
    <div
      data-testid="read-only-banner"
      role="status"
      className="flex shrink-0 items-center justify-between gap-3 bg-brand px-4 py-2 text-xs font-semibold text-white"
    >
      <span className="min-w-0 truncate">👁 Koʻrish rejimi: {name}</span>
      <button
        type="button"
        className="tap shrink-0 rounded-full bg-white/20 px-3 py-1"
        onClick={() => {
          endView();
          window.location.replace(adminHomeUrl());
        }}
      >
        chiqish
      </button>
    </div>
  );
}

/** T-351, T-373: faqat xodimga, sahifa tepasida: admin panel, o'quvchi va ota-ona ko'rinishi orasida almashish */
export function StaffViewBar() {
  const user = useAuth((s) => s.user);
  const navigate = useNavigate();
  const open = useSwitchView();
  if (!user?.staffView) return null;
  if (user.staffView.readOnly) return <ReadOnlyBanner name={user.staffView.studentName ?? ""} />;
  // Bosilgan zahoti belgilanadi, javob kutilmaydi
  const now = open.isPending ? open.variables.view : user.role;
  const go = (view: ViewRole) => {
    if (view === now || open.isPending) return;
    open.mutate({ view }, { onSuccess: () => navigate("/", { replace: true }) });
  };
  return (
    <div className="shrink-0 px-4 pt-2" data-testid="staff-view">
      <div role="group" aria-label="Koʻrinish" className="mx-auto flex w-fit rounded-full bg-hint/10 p-0.5">
        <Choice
          label="Admin"
          on={false}
          onClick={() => {
            endView();
            window.location.replace(adminHomeUrl());
          }}
        />
        {VIEWS.filter((v) => v.view === "STUDENT" || user.staffView?.pick).map((v) => (
          <Choice key={v.view} label={v.label} on={v.view === now} onClick={() => go(v.view)} />
        ))}
      </div>
      {open.isError && (
        <p role="alert" className="pt-1 text-center text-xs text-danger">
          {open.error.message}
        </p>
      )}
    </div>
  );
}
