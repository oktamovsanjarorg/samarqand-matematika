import { NavLink } from "react-router-dom";
import { bottomItems, type NavGroup } from "./nav";
import { useNavBadges } from "./SideNav";

/**
 * Telefonda pastki panel (T-209): har kungi bo'limlar — Bosh sahifa, O'quvchilar, Davomat, To'lovlar, AI yordamchi.
 * Qolgan bo'limlar tepadagi "Menyu"da. Yordamchida huquqi yo'q bo'lim ko'rinmaydi.
 */
export function BottomNav({ groups }: { groups: NavGroup[] }) {
  const badges = useNavBadges();
  const items = bottomItems(groups);
  if (items.length < 2) return null;
  return (
    <nav
      aria-label="Pastki menyu"
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-hint/15 bg-section/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      {items.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          className={({ isActive }) =>
            `tap relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-center text-[11px] font-semibold leading-tight ${
              isActive ? "text-brand" : "text-hint"
            }`
          }
        >
          <Icon size={22} />
          {label}
          {(badges[to] ?? 0) > 0 && (
            <span
              className="absolute left-1/2 top-1 ml-2 min-w-5 rounded-full bg-danger px-1.5 text-center text-[11px] font-bold leading-5 text-white tabular-nums"
              aria-hidden="true"
            >
              {badges[to]}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
