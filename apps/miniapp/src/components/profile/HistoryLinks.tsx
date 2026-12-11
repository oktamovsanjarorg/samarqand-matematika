import {
  CalendarCheck,
  ChevronRight,
  ClipboardList,
  CreditCard,
  MessageCircle,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";

type LinkDef = { to: string; icon: LucideIcon; title: string; hint: string };

/** Natijalar sahifasi pastida: batafsil tarix (T-065, T-345) */
export const HISTORY_LINKS: LinkDef[] = [
  { to: "/mistakes", icon: RotateCcw, title: "Xatolarim", hint: "Xato ishlangan savollar: yechimi bilan" },
  { to: "/weekly", icon: CalendarCheck, title: "Haftalik testlar", hint: "Ball va oʻrin, yopilgandan keyin" },
  { to: "/mocks", icon: ClipboardList, title: "Mock va offline imtihonlar", hint: "Barcha natijalar" },
];

export const STUDENT_LINKS: LinkDef[] = [
  {
    to: "/messages",
    icon: MessageCircle,
    title: "Ustozga yozish",
    hint: "Savol yoki xabar, javobi shu yerda",
  },
  { to: "/billing", icon: CreditCard, title: "Obuna va toʻlovlar", hint: "Tarif, chek, muddat" },
];

export function LinkList({ links, label }: { links: LinkDef[]; label: string }) {
  return (
    <nav className="card divide-y divide-hint/10 py-1" aria-label={label}>
      {links.map((l) => (
        <Link key={l.to} to={l.to} className="tap flex items-center gap-3 py-3">
          <l.icon size={20} className="shrink-0 text-brand" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{l.title}</p>
            <p className="text-xs text-hint">{l.hint}</p>
          </div>
          <ChevronRight size={18} className="shrink-0 text-hint" />
        </Link>
      ))}
    </nav>
  );
}
