import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useFoot } from "../store/foot";

/**
 * Pastdagi asosiy tugma (docs/redesign/DESIGN.md: barmoq yetadigan joyda). AppLayout'dagi joyga chiziladi
 * va shu paytda pastki menyu yashirinadi: test ishlashda boshqa bo'limga tasodifan o'tib ketilmaydi.
 */
export function Foot({ children }: { children: ReactNode }) {
  const slot = useFoot((s) => s.slot);
  const add = useFoot((s) => s.add);
  useEffect(() => add(), [add]);
  if (!slot) return null;
  return createPortal(
    <div className="border-t border-line bg-section px-4 pb-[calc(12px+var(--tg-safe-area-inset-bottom,0px))] pt-3">
      <div className="mx-auto max-w-xl">{children}</div>
    </div>,
    slot,
  );
}
