import { attachPanZoom, type PanZoomControl } from "@samarqand/shared";
import { Minus, Plus, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const BTN = "tap flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/15 text-white";

/** Pastki qator: nomi, kattalashtirish tugmalari va yopish */
function Bar(p: { title: string; percent: number; zoomBy: (k: number) => void; onClose: () => void }) {
  return (
    <div className="flex items-center gap-2 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-white/80">{p.title}</span>
      <button type="button" className={BTN} onClick={() => p.zoomBy(1 / 1.5)} aria-label="Kichraytirish">
        <Minus size={20} />
      </button>
      <span
        className="w-12 text-center text-xs font-bold tabular-nums text-white/80"
        data-testid="zoom-percent"
      >
        {p.percent}%
      </span>
      <button type="button" className={BTN} onClick={() => p.zoomBy(1.5)} aria-label="Kattalashtirish">
        <Plus size={20} />
      </button>
      <button type="button" className={BTN} onClick={p.onClose} aria-label="Yopish" autoFocus>
        <X size={20} />
      </button>
    </div>
  );
}

/**
 * T-356: rasm to'liq ekranda: ikki barmoq, ikki marta bosish, g'ildirak yoki tugmalar bilan kattalashadi,
 * barmoq bilan suriladi. Telegram ilovasida brauzer oynasi yo'q, shuning uchun o'zimizniki
 */
export function ImageViewer(p: { title: string; onClose: () => void; children: ReactNode }) {
  const view = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const zoom = useRef<PanZoomControl | null>(null);
  const [percent, setPercent] = useState(100);
  const { onClose } = p;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => {
    if (!view.current || !content.current) return;
    const control = attachPanZoom(view.current, content.current, setPercent);
    zoom.current = control;
    return () => control.detach();
  }, []);
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={p.title}
      className="fixed inset-0 z-50 flex flex-col bg-black"
      data-testid="image-viewer"
    >
      <div ref={view} className="relative min-h-0 flex-1 touch-none select-none overflow-hidden">
        <div
          ref={content}
          className="absolute left-0 top-0 w-full origin-top-left [&_img]:pointer-events-none"
        >
          {p.children}
        </div>
      </div>
      <Bar title={p.title} percent={percent} zoomBy={(k) => zoom.current?.zoomBy(k)} onClose={p.onClose} />
    </div>,
    document.body,
  );
}
