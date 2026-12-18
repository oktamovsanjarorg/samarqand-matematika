import { useContext, useEffect, useRef, useState } from "react";
import { UNSAFE_NavigationContext, type Navigator } from "react-router-dom";

/**
 * Saqlanmagan o'zgarish bilan sahifadan chiqishni to'xtatish. BrowserRouter'da `useBlocker` yo'q, shu sabab
 * ilova ichidagi o'tishlar (havola, guruh/oy almashtirish) `navigator.push/replace` orqali ushlanadi:
 * `ask(proceed)` chaqiriladi, foydalanuvchi "tashlab ketish" yoki saqlashni tanlasa `proceed()` o'tishni bajaradi.
 * Brauzerni yopish/yangilash uchun `beforeunload` ogohlantirishi.
 */
export function useLeaveGuard(active: boolean, ask: (proceed: () => void) => void) {
  const { navigator } = useContext(UNSAFE_NavigationContext);
  const askRef = useRef(ask);
  askRef.current = ask;
  useEffect(() => {
    if (!active) return;
    const nav = navigator as Navigator;
    const { push, replace } = nav;
    nav.push = (...a: Parameters<Navigator["push"]>) => askRef.current(() => push.apply(nav, a));
    nav.replace = (...a: Parameters<Navigator["replace"]>) => askRef.current(() => replace.apply(nav, a));
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => {
      nav.push = push;
      nav.replace = replace;
      window.removeEventListener("beforeunload", warn);
    };
  }, [active, navigator]);
}

/**
 * Saqlanmagan o'zgarish bilan oy/guruh/sahifa almashtirish tasdig'i: `ask(go)` — o'tishni to'xtatadi
 * (qoralama bo'sh bo'lsa darhol bajaradi), dialogdan keyin `save`/`discard`/`stay`
 */
export function useLeaveChoice(d: { count: number; save: () => Promise<boolean>; discard: () => void }) {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const ask = (go: () => void) => (d.count > 0 ? setPending(() => go) : go());
  useLeaveGuard(d.count > 0, (proceed) => setPending(() => proceed));
  const leave = async (save: boolean) => {
    if (save && !(await d.save())) return;
    if (!save) d.discard();
    const go = pending;
    setPending(null);
    go?.();
  };
  return { open: pending !== null, ask, leave, stay: () => setPending(null) };
}
