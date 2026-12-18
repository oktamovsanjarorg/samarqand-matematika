import type { ReactNode } from "react";

/**
 * Ilova ekrani: oq bloklar chetdan chetga, orasi 10px (docs/redesign/DESIGN.md). Manfiy chet AppLayout'ning
 * p-4 ichki chetini qaytaradi; kompyuterda o'rtada, tor ustunda.
 */
export function Screen({ children }: { children: ReactNode }) {
  return <div className="-mx-4 -mt-4 flex flex-col gap-2.5 md:mx-auto md:max-w-xl">{children}</div>;
}

/** Sahifa nomi va ostida ikkinchi qator */
export function ScreenHead({ title, sub }: { title: string; sub?: ReactNode }) {
  return (
    <header className="px-4 pb-0.5 pt-3.5 md:px-0">
      <h1 className="text-title">{title}</h1>
      {sub && <p className="text-sub text-hint">{sub}</p>}
    </header>
  );
}
