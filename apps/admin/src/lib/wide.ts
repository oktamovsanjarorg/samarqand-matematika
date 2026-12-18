import { useSyncExternalStore } from "react";

/** Kompyuter kengligi (Tailwind `lg`): yon menyu ko'rinadigan joy */
const QUERY = "(min-width: 1024px)";

const subscribe = (onChange: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", onChange);
  return () => m.removeEventListener("change", onChange);
};

export const useWide = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
