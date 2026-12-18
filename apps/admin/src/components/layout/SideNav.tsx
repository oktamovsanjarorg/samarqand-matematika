import { dashboardBadges } from "@samarqand/shared";
import { Link, useLocation } from "react-router-dom";
import { useDashboard } from "../../lib/dashboard";
import { isActive, type NavGroup, type NavItem } from "./nav";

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
      className="min-w-5 rounded-full bg-danger px-1.5 text-center text-[11px] font-bold leading-5 text-white tabular-nums"
      aria-hidden="true"
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

/** R-06: tanlangan bo'lim yengil fonda, belgisi brend rangida. Davomat sahifasida "Guruhlar" yonadi */
function Item(p: { it: NavItem; n: number; compact: boolean; onNavigate?: () => void }) {
  const { it, compact } = p;
  const on = isActive(it.to, useLocation().pathname);
  return (
    <Link
      to={it.to}
      onClick={p.onNavigate}
      title={compact ? it.label : undefined}
      aria-label={compact ? it.label : undefined}
      aria-current={on ? "page" : undefined}
      className={`tap relative flex min-h-11 items-center gap-3 rounded-xl text-[15px] lg:min-h-9 lg:text-sm ${
        compact ? "justify-center px-0" : "px-3"
      } ${on ? "bg-brand/10 font-semibold text-text [&>svg]:text-brand" : "font-medium text-text/80 hover:bg-hint/10 [&>svg]:text-hint"}`}
    >
      <it.Icon size={19} aria-hidden="true" />
      {!compact && <span className="min-w-0 flex-1 truncate">{it.label}</span>}
      <Badge n={p.n} compact={compact} />
    </Link>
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
    <nav aria-label="Boʻlimlar" className="space-y-2">
      {p.groups.map((g, i) => (
        <div key={g.title ?? "top"} className="space-y-0.5">
          {i > 0 && <hr className="mx-2 mb-2 border-hint/15" />}
          {g.items.map((it) => (
            <Item key={it.to} it={it} n={badges[it.to] ?? 0} compact={compact} onNavigate={p.onNavigate} />
          ))}
        </div>
      ))}
    </nav>
  );
}
