import { holdSplash, syncSplash } from "@samarqand/shared";
import { useLayoutEffect, type ReactNode } from "react";

/** Shu komponent turgan paytda logotip chizilib turadi (shared/splash-dom.ts) */
export function Splash() {
  useLayoutEffect(holdSplash, []);
  return null;
}

/** Birinchi chizilishdan keyin: hech kim kutmayotgan bo'lsa yuklanish ekrani yopiladi */
export function SplashGate({ children }: { children: ReactNode }) {
  useLayoutEffect(syncSplash, []);
  return children;
}
