/**
 * T-365: yuklanish ekrani index.html ichida (packages/ui-tokens/splash.html) va skriptdan oldin chiziladi.
 * Bu yerda faqat ko'rsatiladi va yashiriladi: React uni qayta yaratmaydi, chizilish uzilmaydi.
 */
import { useLayoutEffect, type ReactNode } from "react";

let waiting = 0;
function sync(): void {
  document.getElementById("splash")?.classList.toggle("done", waiting === 0);
}

/** Shu komponent turgan paytda logotip chizilib turadi */
export function Splash() {
  useLayoutEffect(() => {
    waiting += 1;
    sync();
    return () => {
      waiting -= 1;
      sync();
    };
  }, []);
  return null;
}

/** Birinchi chizilishdan keyin: hech kim kutmayotgan bo'lsa yuklanish ekrani yopiladi */
export function SplashGate({ children }: { children: ReactNode }) {
  useLayoutEffect(sync, []);
  return children;
}
