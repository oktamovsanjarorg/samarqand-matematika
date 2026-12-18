import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { FullscreenToggle } from "@samarqand/ui";
import { Suspense, useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { tgApp } from "../lib/telegram";
import type { Session } from "../lib/session";
import { usePermissions } from "../lib/permissions";
import { navGroups, sectionLabel, type NavGroup } from "./layout/nav";
import { BottomNav } from "./layout/BottomNav";
import { SideNav } from "./layout/SideNav";
import { UserRow } from "./layout/UserRow";
import { ViewSwitch } from "./layout/ViewSwitch";
import { PageBoundary } from "./PageBoundary";
import type { LayoutContext } from "../pages/MorePage";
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

/**
 * Admin karkasi (R-06): kompyuterda chap yon menyu; telefonda pastki 5 tab (oxirgisi "Yana"), tepa panel yo'q:
 * sarlavha har sahifaning o'zida. Telegram butun ekranida tepada faqat nom (Telegram tugmalari qatorida, T-391)
 */
export function AdminLayout({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const groups = navGroups(session.user.role, usePermissions());
  const { pathname } = useLocation();
  useEffect(prefetchTabs, []);
  return (
    <div className="min-h-screen lg:flex">
      <DesktopSide session={session} groups={groups} onLogout={onLogout} />
      <header className="tg-bar sticky top-0 z-20 hidden items-center bg-surface/95 px-4 backdrop-blur lg:!hidden">
        <p className="tg-bar-title min-w-0 truncate text-center font-extrabold text-brand">
          Samarqand matematika
        </p>
      </header>
      {/* Pastki panel ostida qolmasin: telefonda pastdan joy. T-380: Xabarlar Telegram kabi butun ekranda */}
      <div className="min-w-0 flex-1">
        <FullscreenToggle app={tgApp} />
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
                <Outlet context={{ onLogout } satisfies LayoutContext} />
              </BackFrom>
            </Suspense>
          </PageBoundary>
        </main>
      </div>
      <BottomNav groups={groups} />
      <Notice />
    </div>
  );
}
