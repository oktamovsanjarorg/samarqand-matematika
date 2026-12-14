import { ROLE_LABELS } from "@samarqand/shared";
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import type { Session } from "../lib/session";
import { usePermissions } from "../lib/permissions";
import { navGroups, sectionLabel, type NavGroup } from "./layout/nav";
import { BottomNav } from "./layout/BottomNav";
import { SideNav } from "./layout/SideNav";
import { UserRow } from "./layout/UserRow";
import { ViewSwitch } from "./layout/ViewSwitch";
import { PageBoundary } from "./PageBoundary";
import { prefetchTabs } from "../pages/tab-chunks";
import { SkeletonList } from "./ui";
import { BackFrom } from "./BackNav";
import { Notice } from "./Notice";

/** Bo'lim: manzilning birinchi qismi ("/students/123" → "students") */
const section = (pathname: string) => pathname.split("/")[1] ?? "";

function Brand() {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <img src="/admin/logo.jpg" alt="" className="h-9 w-9 shrink-0 rounded-lg" />
      <p className="font-extrabold leading-tight text-brand">Samarqand matematika</p>
    </div>
  );
}

const COLLAPSE_KEY = "admin.side.collapsed";

/** T-273: kompyuterda yon panel ☰ bilan yig'iladi (faqat belgilar); tanlov brauzerda eslab qolinadi */
function useCollapsed(): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === "1");
  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      return !c;
    });
  return [collapsed, toggle];
}

function DesktopSide(p: { session: Session; groups: NavGroup[]; onLogout: () => void }) {
  const [collapsed, toggle] = useCollapsed();
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside
      className={`sticky top-0 z-30 hidden h-screen shrink-0 flex-col gap-4 border-r border-hint/15 bg-section lg:flex ${collapsed ? "w-[4.5rem] p-2 pt-4" : "w-64 p-3 pt-4"}`}
    >
      <div className={`flex items-start gap-2 ${collapsed ? "flex-col items-center" : "justify-between"}`}>
        {collapsed ? <img src="/admin/logo.jpg" alt="" className="h-10 w-10 rounded-lg" /> : <Brand />}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Menyuni yoyish" : "Menyuni yigʻish"}
          aria-expanded={!collapsed}
          title={collapsed ? "Menyuni yoyish" : "Menyuni yigʻish"}
          className="tap flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-hint hover:bg-hint/10"
        >
          <Icon size={20} />
        </button>
      </div>
      {/* T-371: faqat ro'yxat suriladi, pastdagi qatorlar doim ko'rinib turadi */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <SideNav groups={p.groups} compact={collapsed} />
      </div>
      <div className="space-y-1">
        <ViewSwitch compact={collapsed} />
        <UserRow session={p.session} onLogout={p.onLogout} compact={collapsed} />
      </div>
    </aside>
  );
}

function MobileMenu(p: { session: Session; groups: NavGroup[]; onLogout: () => void; onClose: () => void }) {
  const { session, groups, onLogout, onClose } = p;
  return (
    <div className="fixed inset-0 z-30 lg:hidden" role="dialog" aria-modal="true" aria-label="Menyu">
      <button
        type="button"
        aria-label="Menyuni yopish"
        className="absolute inset-0 bg-text/40"
        onClick={onClose}
      />
      <div className="tg-safe-top absolute inset-y-0 left-0 flex w-80 max-w-[85vw] flex-col gap-4 bg-section p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4 shadow-xl">
        <div className="flex items-center gap-3">
          <img src="/admin/logo.jpg" alt="" className="h-9 w-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[15px] font-semibold">{session.user.firstName}</p>
            <p className="text-xs text-hint">{ROLE_LABELS[session.user.role]}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="tap flex h-10 w-10 items-center justify-center text-hint"
          >
            <X size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <SideNav groups={groups} onNavigate={onClose} />
        </div>
        {/* T-373: ko'rinish almashtirish va chiqish bitta qatorda (ona tili loyihasidagidek) */}
        <div className="flex items-center border-t border-hint/15 pt-2">
          <ViewSwitch />
          <button
            type="button"
            onClick={onLogout}
            className="tap ml-auto flex h-9 items-center gap-1 whitespace-nowrap rounded-lg px-1.5 text-[13px] font-medium text-danger hover:bg-danger/10"
          >
            <LogOut size={16} aria-hidden="true" /> Chiqish
          </button>
        </div>
      </div>
    </div>
  );
}

/** Admin karkasi: kompyuterda chap yon panel; telefonda tepa panel, ochiladigan menyu va pastki panel (T-209) */
export function AdminLayout({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const groups = navGroups(session.user.role, usePermissions());
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(prefetchTabs, []);
  return (
    <div className="min-h-screen lg:flex">
      <DesktopSide session={session} groups={groups} onLogout={onLogout} />
      {/* T-391: bitta yupqa qator; Telegram butun ekranida Telegram tugmalari qatoriga tushadi (index.css .tg-bar) */}
      <header className="tg-bar sticky top-0 z-20 flex items-center gap-2 border-b border-hint/15 bg-section/95 px-4 py-1 backdrop-blur lg:hidden">
        {/* T-368: menyu chapdan chiqadi, tugmasi ham chapda */}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Menyu"
          aria-expanded={open}
          className="tg-bar-menu tap -ml-2 flex h-11 w-11 items-center justify-center rounded-xl text-text"
        >
          <Menu size={22} />
        </button>
        <img src="/admin/logo.jpg" alt="" className="tg-bar-logo h-7 w-7 rounded-md" />
        <p className="tg-bar-title min-w-0 flex-1 truncate text-sm font-extrabold text-brand">
          Samarqand matematika
        </p>
      </header>
      {open && (
        <MobileMenu session={session} groups={groups} onLogout={onLogout} onClose={() => setOpen(false)} />
      )}
      {/* Pastki panel ostida qolmasin: telefonda pastdan joy */}
      {/* T-380: Xabarlar Telegram kabi butun ekranda: chetdan bo'sh joysiz */}
      <main
        className={
          pathname.startsWith("/messages")
            ? "w-full min-w-0 flex-1"
            : "mx-auto w-full max-w-5xl min-w-0 flex-1 p-4 pb-24 lg:p-8"
        }
      >
        {/* T-132: lazy sahifa yuklanguncha menyu joyida qoladi. key: React Router o'tishni startTransition bilan
            qiladi, shunda eski sahifa yangi bo'lak yuklanguncha qotib turardi; yangi chegara skeletni darhol ko'rsatadi.
            Kalit bo'lim (/ai, /students): bo'lim ichidagi tablar (/ai/chats) qayta yaratilmaydi, holati saqlanadi */}
        <PageBoundary resetKey={pathname}>
          <Suspense key={section(pathname)} fallback={<SkeletonList rows={3} />}>
            <BackFrom label={sectionLabel(pathname)}>
              <Outlet />
            </BackFrom>
          </Suspense>
        </PageBoundary>
      </main>
      <BottomNav groups={groups} onMenu={() => setOpen(true)} />
      <Notice />
    </div>
  );
}
