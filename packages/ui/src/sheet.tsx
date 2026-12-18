import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * Pastdan chiqadigan oyna: qisqa amal uchun (naqd to'lov, filtr, tasdiq). Kompyuterda o'rtada.
 * Esc yoki fonga bosish yopadi; ochilganda fokus oynaga o'tadi, yopilganda avvalgi joyiga qaytadi.
 * Telegram "orqaga" tugmasi ilovada ulanadi (paket Telegram'ni bilmaydi).
 */
export function Sheet(props: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Pastdagi asosiy tugma */
  footer?: ReactNode;
  testId?: string;
}) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const { open } = props;
  // onClose har renderda yangi bo'lishi mumkin: effektga kirsa, maydonga yozayotganda fokus ko'chib ketardi
  const close = useRef(props.onClose);
  useEffect(() => {
    close.current = props.onClose;
  });
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    // Ichida autoFocus maydon bo'lsa fokus shunda qoladi
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus();
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus();
    };
  }, [open]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-text/45 md:items-center"
      onClick={(e) => e.target === e.currentTarget && props.onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        tabIndex={-1}
        data-testid={props.testId}
        className="flex max-h-[90dvh] w-full flex-col gap-3.5 overflow-y-auto rounded-t-sheet bg-section px-4 pb-[calc(20px+var(--tg-safe-area-inset-bottom,0px))] pt-[18px] outline-none md:max-w-md md:rounded-sheet"
      >
        <h2 id={id} className="text-block">
          {props.title}
        </h2>
        {props.children}
        {props.footer}
      </div>
    </div>
  );
}
