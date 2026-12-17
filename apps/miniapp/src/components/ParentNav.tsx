import { BottomNav, type LinkRender } from "@samarqand/ui";
import { HeartHandshake, MessageCircle, User } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

// Ota-onaga darslar, testlar va AI kerak emas: Farzandim, ustozga yozish (T-360) va Profil (T-070)
const TABS = [
  { href: "/", label: "Farzandim", icon: <HeartHandshake size={22} aria-hidden /> },
  { href: "/messages", label: "Ustoz", icon: <MessageCircle size={22} aria-hidden /> },
  { href: "/profile", label: "Profil", icon: <User size={22} aria-hidden /> },
];

const link: LinkRender = ({ href, children, ...rest }) => (
  <Link to={href} {...rest}>
    {children}
  </Link>
);

/** Ota-onaning pastki menyusi. Farzand sahifasining ichki manzillari (to'lov, natija) "Farzandim"da turadi */
export function ParentNav() {
  const { pathname } = useLocation();
  const active = TABS.find((t) => t.href !== "/" && pathname.startsWith(t.href))?.href ?? "/";
  return <BottomNav items={TABS} active={active} link={link} label="Pastki menyu" />;
}
