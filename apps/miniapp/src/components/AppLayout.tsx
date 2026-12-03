import { BookOpen, Home, User } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../store/auth";
import { PageBoundary } from "./PageBoundary";

const TABS = [
  { to: "/lessons", label: "Darslar", Icon: BookOpen },
  { to: "/", label: "Asosiy", Icon: Home },
  { to: "/profile", label: "Profil", Icon: User },
];

/**
 * T-134: pastki tab sahifalari (T-131 da alohida chunk) brauzer bo'sh turganda oldindan yuklanadi:
 * tab birinchi bosilganda kutish bo'lmasin. Xato bo'lsa jim: sahifa bosilganda baribir yuklanadi.
 */
function usePrefetchTabs(isParent: boolean) {
  useEffect(() => {
    const load = () => {
      void import("../pages/ProfilePage").catch(() => undefined);
      if (!isParent) void import("../pages/LessonsPage").catch(() => undefined);
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(load, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(load, 1500);
    return () => clearTimeout(t);
  }, [isParent]);
}

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

/** Klaviatura shuncha px dan ko'p joy egallasa "ochiq" deyiladi (manzil satri kabi mayda o'zgarishlar hisobga olinmaydi) */
const KEYBOARD_PX = 120;
const viewportHeight = () => window.visualViewport?.height ?? window.innerHeight;

/**
 * Klaviatura ochiqmi: maydonga yozilmoqda VA ekran balandligi sezilarli kichraygan.
 * Faqat fokusga qaralmaydi: aks holda kompyuterda (klaviatura yo'q) ham menyu yo'qolib, sahifa siljirdi.
 */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let tallest = viewportHeight();
    const update = () => {
      const h = viewportHeight();
      tallest = Math.max(tallest, h);
      setOpen(isTyping(document.activeElement) && tallest - h > KEYBOARD_PX);
    };
    const vv = window.visualViewport;
    vv?.addEventListener("resize", update);
    window.addEventListener("resize", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      vv?.removeEventListener("resize", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
    };
  }, []);
  return open;
}

/** Pastki navigatsiya: 3 tab, o'rtadagisi "Asosiy" (docs/11-ux.md) */
export function AppLayout() {
  // Ota-onaga darslar kerak emas (hammasi yopiq ko'rinardi): faqat Asosiy va Profil (T-070)
  const isParent = useAuth((s) => s.user?.role === "PARENT");
  const tabs = isParent ? TABS.filter((t) => t.to !== "/lessons") : TABS;
  usePrefetchTabs(isParent);
  const { pathname } = useLocation();
  const keyboard = useKeyboardOpen();
  return (
    // fixed: hujjat siljisa (iOS "rezina" aylantirish) ham pastki menyu joyida qoladi
    <div className="fixed inset-0 flex flex-col pt-safe-top">
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        {/* T-131: lazy sahifa yuklanguncha navigatsiya joyida qoladi */}
        <PageBoundary resetKey={pathname}>
          <Suspense fallback={<div className="skeleton h-64" aria-busy="true" />}>
            <Outlet />
          </Suspense>
        </PageBoundary>
      </main>
      <nav
        aria-label="Pastki menyu"
        className={`shrink-0 ${keyboard ? "hidden" : "grid"} ${isParent ? "grid-cols-2" : "grid-cols-3"} border-t border-hint/15 bg-section pb-safe-bottom`}
      >
        {tabs.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `tap flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                isActive ? "text-brand" : "text-hint"
              }`
            }
          >
            <Icon size={22} />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
