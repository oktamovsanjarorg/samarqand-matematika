import { BottomNav, FullscreenToggle, type LinkRender, type NavItem } from "@samarqand/ui";
import { BarChart3, Bot, HeartHandshake, MessageCircle, PencilRuler, Sun, User } from "lucide-react";
import { useIsFetching } from "@tanstack/react-query";
import { Suspense, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { useProfile } from "../lib/me";
import { tg } from "../lib/telegram";
import { activeTab } from "../lib/tabs";
import { useAuth } from "../store/auth";
import { useFoot } from "../store/foot";
import { PageBoundary } from "./PageBoundary";
import { StaffViewBar } from "./StaffViewBar";

const tab = (href: string, label: string, Icon: typeof Sun): NavItem => ({
  href,
  label,
  icon: <Icon size={22} aria-hidden />,
});

/** R-03: "Mashq" faqat nashr qilingan test yoki dars bo'lsa chiqadi: bo'sh tab ko'rsatilmaydi */
const studentTabs = (hasPractice: boolean): NavItem[] => [
  tab("/", "Bugun", Sun),
  ...(hasPractice ? [tab("/practice", "Mashq", PencilRuler)] : []),
  tab("/results", "Natijalar", BarChart3),
  tab("/tutor", "AI yordamchi", Bot),
  tab("/profile", "Profil", User),
];
// Ota-onaga mashq va AI kerak emas: Farzandim, ustozga yozish (T-360) va Profil (T-070)
const PARENT_TABS = [
  tab("/", "Farzandim", HeartHandshake),
  tab("/messages", "Ustoz", MessageCircle),
  tab("/profile", "Profil", User),
];

const routerLink: LinkRender = ({ href, children, ...rest }) => (
  <Link to={href} {...rest}>
    {children}
  </Link>
);

/**
 * T-134: pastki tab sahifalari (T-131 da alohida chunk) brauzer bo'sh turganda oldindan yuklanadi:
 * tab birinchi bosilganda kutish bo'lmasin. Xato bo'lsa jim: sahifa bosilganda baribir yuklanadi.
 * t1218: birinchi ekran so'rovlari tugagach boshlanadi: sekin internetda ~25 ta chunk ular bilan bir vaqtda
 * ketib, "Bugun" ma'lumotini kechiktirardi. So'rovlar tugamasa ham PREFETCH_MAX_MS dan keyin yuklanadi.
 */
const PREFETCH_MAX_MS = 6000;

function prefetchTabs(isParent: boolean) {
  void import("../pages/ProfilePage").catch(() => undefined);
  if (isParent) return void import("../pages/MessagesPage").catch(() => undefined);
  void import("../pages/PracticePage").catch(() => undefined);
  void import("../pages/ResultsPage").catch(() => undefined);
  void import("../pages/TutorPage").catch(() => undefined);
}

function usePrefetchTabs(isParent: boolean) {
  const settled = useIsFetching() === 0;
  const [late, setLate] = useState(false);
  const done = useRef(false);
  useEffect(() => {
    const t = setTimeout(() => setLate(true), PREFETCH_MAX_MS);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (done.current || !(settled || late)) return;
    const load = () => {
      done.current = true;
      prefetchTabs(isParent);
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(load, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [isParent, settled, late]);
}

/** Alohida komponent: so'rovlar holati o'zgarganda butun layout qayta chizilmasin */
function PrefetchTabs({ isParent }: { isParent: boolean }) {
  usePrefetchTabs(isParent);
  return null;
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

/** Pastki navigatsiya: o'quvchiga 4 yoki 5 tab, ota-onaga 3 (docs/11-ux.md) */
export function AppLayout() {
  const isParent = useAuth((s) => s.user?.role === "PARENT");
  const hasPractice = !!useProfile().data?.hasPractice;
  const { pathname } = useLocation();
  const keyboard = useKeyboardOpen();
  const setSlot = useFoot((s) => s.setSlot);
  const footed = useFoot((s) => s.count > 0);
  return (
    // fixed: hujjat siljisa (iOS "rezina" aylantirish) ham pastki menyu joyida qoladi
    <div className="fixed inset-0 flex flex-col pt-safe-top">
      <PrefetchTabs isParent={isParent} />
      <FullscreenToggle app={tg} />
      <StaffViewBar />
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
        {/* T-131: lazy sahifa yuklanguncha navigatsiya joyida qoladi */}
        <PageBoundary resetKey={pathname}>
          <Suspense fallback={<div className="skeleton h-64" aria-busy="true" />}>
            <Outlet />
          </Suspense>
        </PageBoundary>
      </main>
      <div ref={setSlot} className="shrink-0" />
      <div className={keyboard || footed ? "hidden" : "shrink-0"}>
        <BottomNav
          label="Pastki menyu"
          items={isParent ? PARENT_TABS : studentTabs(hasPractice)}
          active={activeTab(pathname, isParent)}
          link={routerLink}
        />
      </div>
    </div>
  );
}
