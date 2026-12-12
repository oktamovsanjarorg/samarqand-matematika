import { GraduationCap, UsersRound } from "lucide-react";
import { usePermissions } from "../../lib/permissions";
import { useStaffView } from "../../lib/staff-view";

const VIEWS = [
  { view: "STUDENT", label: "Oʻquvchi", Icon: GraduationCap },
  { view: "PARENT", label: "Ota-ona", Icon: UsersRound },
] as const;

/** T-351, T-373: ilovani o'quvchi yoki ota-ona ko'zi bilan ochish: menyu ostidagi ixcham qator */
export function ViewSwitch({ compact = false }: { compact?: boolean }) {
  const open = useStaffView();
  // T-378: ota-ona ko'rinishi faqat o'quvchini tanlay oladigan xodimga: aks holda bo'sh kabinet chiqardi
  const pick = usePermissions().includes("STUDENTS");
  const views = VIEWS.filter((v) => v.view === "STUDENT" || pick);
  return (
    <div
      role="group"
      aria-label="Ilovani koʻrish"
      className={compact ? "flex flex-col items-center gap-0.5" : "flex items-center gap-0.5"}
    >
      {views.map(({ view, label, Icon }) => (
        <button
          key={view}
          type="button"
          disabled={open.isPending}
          onClick={() => open.mutate({ view })}
          title={`Ilovani koʻrish: ${label}`}
          aria-label={compact ? label : undefined}
          className={`tap flex items-center gap-1 whitespace-nowrap rounded-lg text-[13px] font-medium text-text/80 hover:bg-hint/10 hover:text-text disabled:opacity-50 ${compact ? "h-10 w-10 justify-center" : "h-9 px-1.5"}`}
        >
          <Icon size={compact ? 18 : 16} className="shrink-0 text-hint" aria-hidden="true" />
          {!compact && label}
        </button>
      ))}
    </div>
  );
}
