import type { ReactNode } from "react";

/**
 * Ota-ona ekrani: oq bloklar chetdan chetga, orasi 10px (docs/redesign/DESIGN.md). Manfiy chet AppLayout'ning
 * p-4 ichki chetini qaytaradi; kompyuterda o'rtada, tor ustunda.
 */
export function ParentScreen({ children }: { children: ReactNode }) {
  return <div className="-mx-4 -mt-4 flex flex-col gap-2.5 md:mx-auto md:max-w-2xl">{children}</div>;
}

export function Loading() {
  return (
    <div className="flex flex-col gap-2.5 px-4 pt-4" aria-busy="true">
      <div className="skeleton h-14" />
      <div className="skeleton h-24" />
      <div className="skeleton h-64" />
    </div>
  );
}
