import type { ReactNode } from "react";

/** Qadam ostidagi asosiy tugma: pastki menyu ustida, doim ko'rinib turadi */
export function Foot({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-[calc(4rem+var(--tg-safe-area-inset-bottom,0px))] z-10 space-y-2 border-t border-line bg-section px-4 py-3 md:rounded-block md:border-0 lg:bottom-0">
      {children}
    </div>
  );
}
