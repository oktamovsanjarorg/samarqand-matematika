import { BottomNav as Tabs, type LinkRender } from "@samarqand/ui";
import { Link, useLocation } from "react-router-dom";
import { activeTab, bottomItems, type NavGroup } from "./nav";
import { useNavBadges } from "./SideNav";

const routerLink: LinkRender = ({ href, children, ...rest }) => (
  <Link to={href} {...rest}>
    {children}
  </Link>
);

/**
 * R-06 (panel-01): telefonda pastki menyu: Bugun, Guruhlar, O'quvchilar, To'lovlar, Yana.
 * Huquqi yo'q tab ko'rinmaydi, "Yana" doim bor: qolgan bo'limlar, ilovani ko'rish va chiqish shu yerda
 */
export function BottomNav({ groups }: { groups: NavGroup[] }) {
  const badges = useNavBadges();
  const { pathname } = useLocation();
  const tabs = bottomItems(groups);
  const items = tabs.map(({ to, label, Icon }) => ({
    href: to,
    label,
    icon: <Icon size={22} aria-hidden="true" />,
    badge: badges[to] ?? 0,
  }));
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 lg:hidden">
      <Tabs items={items} active={activeTab(tabs, pathname)} link={routerLink} label="Pastki menyu" />
    </div>
  );
}
