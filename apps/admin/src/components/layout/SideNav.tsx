import { dashboardBadges } from "@samarqand/shared";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useDashboard } from "../../lib/dashboard";
import type { NavGroup, NavItem } from "./nav";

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

const isActive = (to: string, pathname: string) =>
  to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);

/** T-368: tanlangan bo'lim yengil fonda, belgisi brend rangida (ona tili loyihasidagidek) */
function Item(p: { it: NavItem; n: number; compact: boolean; onNavigate?: () => void }) {
  const { it, compact } = p;
  return (
    <NavLink
      to={it.to}
      end={it.to === "/"}
      onClick={p.onNavigate}
      title={compact ? it.label : undefined}
      aria-label={compact ? it.label : undefined}
      className={({ isActive: on }) =>
        `tap relative flex min-h-11 items-center gap-3 rounded-xl text-[15px] lg:min-h-9 lg:text-sm ${
          compact ? "justify-center px-0" : "px-3"
        } ${on ? "bg-brand/10 font-semibold text-text [&>svg]:text-brand" : "font-medium text-text/80 hover:bg-hint/10 [&>svg]:text-hint"}`
      }
    >
      <it.Icon size={19} aria-hidden="true" />
      {!compact && <span className="min-w-0 flex-1 truncate">{it.label}</span>}
      <Badge n={p.n} compact={compact} />
    </NavLink>
  );
}

const MORE_KEY = "admin.nav.more";
function useMoreOpen(): [boolean, () => void] {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(MORE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggle = () =>
    setOpen((o) => {
      try {
        localStorage.setItem(MORE_KEY, o ? "0" : "1");
      } catch {
        // maxfiy rejim: faqat shu sahifada
      }
      return !o;
    });
  return [open, toggle];
}

function Title({ g, open, onToggle }: { g: NavGroup; open: boolean; onToggle: () => void }) {
  if (!g.title) return null;
  if (!g.collapsible) return <p className="mb-1 px-3 text-xs font-semibold text-hint">{g.title}</p>;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="tap mb-1 flex min-h-9 w-full items-center gap-1 rounded-lg px-3 text-left text-xs font-semibold text-hint hover:text-text"
    >
      {g.title}
      <ChevronDown size={14} aria-hidden="true" className={open ? "" : "-rotate-90"} />
    </button>
  );
}

/**
 * Bo'limlar ro'yxati: yon panelda ham, telefondagi menyuda ham bir xil.
 * T-273: `compact` — kompyuterda yig'ilgan panel: faqat belgilar, nomi `title` va `aria-label` da
 */
export function SideNav(p: { groups: NavGroup[]; onNavigate?: () => void; compact?: boolean }) {
  const badges = useNavBadges();
  const { pathname } = useLocation();
  const [moreOpen, toggleMore] = useMoreOpen();
  const compact = p.compact ?? false;
  return (
    <nav aria-label="Boʻlimlar" className="space-y-5">
      {p.groups.map((g) => {
        const open = compact || !g.collapsible || moreOpen || g.items.some((i) => isActive(i.to, pathname));
        return (
          <div key={g.title ?? "top"}>
            {compact ? (
              g.title && <hr className="mx-2 mb-2 border-hint/15" />
            ) : (
              <Title g={g} open={open} onToggle={toggleMore} />
            )}
            {open && (
              <div className="space-y-0.5">
                {g.items.map((it) => (
                  <Item
                    key={it.to}
                    it={it}
                    n={badges[it.to] ?? 0}
                    compact={compact}
                    onNavigate={p.onNavigate}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
