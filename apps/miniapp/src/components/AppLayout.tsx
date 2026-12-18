import { BarChart3, BookOpen, Bot, ClipboardList, Home, MessageCircle, User } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../store/auth";
import { FullscreenToggle } from "./FullscreenToggle";
import { PageBoundary } from "./PageBoundary";
import { StaffViewBar } from "./StaffViewBar";

/** O'quvchi nima qiladi: test ishlaydi, dars o'qiydi, natijasini ko'radi, AI'dan so'raydi (T-345) */
const STUDENT_TABS = [
  { to: "/", label: "Testlar", Icon: ClipboardList },
  { to: "/lessons", label: "Darslar", Icon: BookOpen },
  { to: "/results", label: "Natijalar", Icon: BarChart3 },
  { to: "/tutor", label: "AI yordamchi", Icon: Bot },
  { to: "/profile", label: "Profil", Icon: User },
];
// Ota-onaga darslar, testlar va AI kerak emas: Asosiy, ustozga yozish (T-360) va Profil (T-070)
const PARENT_TABS = [
  { to: "/", label: "Asosiy", Icon: Home },
  { to: "/messages", label: "Ustozga yozish", Icon: MessageCircle },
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
      if (isParent) return void import("../pages/MessagesPage").catch(() => undefined);
      void import("../pages/LessonsPage").catch(() => undefined);
      void import("../pages/ResultsPage").catch(() => undefined);
      void import("../pages/TutorPage").catch(() => undefined);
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

/** Pastki navigatsiya: o'quvchiga 5 tab, ota-onaga 3 (docs/11-ux.md, T-345) */
export function AppLayout() {
  const isParent = useAuth((s) => s.user?.role === "PARENT");
  const tabs = isParent ? PARENT_TABS : STUDENT_TABS;
  usePrefetchTabs(isParent);
  const { pathname } = useLocation();
  const keyboard = useKeyboardOpen();
  return (
    // fixed: hujjat siljisa (iOS "rezina" aylantirish) ham pastki menyu joyida qoladi
    <div className="fixed inset-0 flex flex-col pt-safe-top">
      <FullscreenToggle />
      <StaffViewBar />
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
        className={`shrink-0 ${keyboard ? "hidden" : "grid"} ${isParent ? "grid-cols-3" : "grid-cols-5"} border-t border-hint/15 bg-section pb-safe-bottom`}
      >
        {tabs.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `tap flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 text-center text-[11px] font-semibold leading-tight ${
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
