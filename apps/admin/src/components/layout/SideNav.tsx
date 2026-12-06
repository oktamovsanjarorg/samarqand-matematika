import { dashboardBadges } from "@samarqand/shared";
import { NavLink } from "react-router-dom";
import { useDashboard } from "../../lib/dashboard";
import type { NavGroup } from "./nav";

/** Bo'limdagi kutilayotgan ishlar soni (bosh sahifa ma'lumotidan) */
export function useNavBadges(): Record<string, number> {
  const d = useDashboard();
  return d.data ? dashboardBadges(d.data) : {};
}

function Badge({ n, compact }: { n: number; compact: boolean }) {
  if (n <= 0) return null;
  return compact ? (
    <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-danger" aria-hidden="true" />
  ) : (
    <span
      className="rounded-full bg-danger px-2 py-0.5 text-xs font-bold text-white tabular-nums"
      aria-hidden="true"
    >
      {n}
    </span>
  );
}

/**
 * Bo'limlar ro'yxati: yon panelda ham, telefondagi menyuda ham bir xil.
 * T-273: `compact` — kompyuterda yig'ilgan panel: faqat belgilar, nomi `title` va `aria-label` da
 */
export function SideNav(p: { groups: NavGroup[]; onNavigate?: () => void; compact?: boolean }) {
  const badges = useNavBadges();
  const compact = p.compact ?? false;
  return (
    <nav aria-label="Boʻlimlar" className="space-y-4">
      {p.groups.map((g) => (
        <div key={g.title} className="space-y-1">
          {compact ? (
            <hr className="mx-2 border-hint/15" />
          ) : (
            <p className="px-3 text-xs font-semibold uppercase tracking-wide text-hint">{g.title}</p>
          )}
          {g.items.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={p.onNavigate}
              title={compact ? label : undefined}
              aria-label={compact ? label : undefined}
              className={({ isActive }) =>
                `tap relative flex min-h-11 items-center gap-3 rounded-xl text-sm font-semibold ${
                  compact ? "justify-center px-0" : "px-3"
                } ${isActive ? "bg-brand text-white" : "text-text hover:bg-hint/10"}`
              }
            >
              <Icon size={18} />
              {!compact && <span className="flex-1">{label}</span>}
              <Badge n={badges[to] ?? 0} compact={compact} />
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}
