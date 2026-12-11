import { useLayoutEffect, type ReactNode } from "react";

/** T-365: index.html ichidagi yuklanish ekrani (packages/ui-tokens/splash.html) birinchi chizilishdan keyin yopiladi */
export function SplashGate({ children }: { children: ReactNode }) {
  useLayoutEffect(() => document.getElementById("splash")?.classList.add("done"), []);
  return children;
}
