import { Maximize2, Minimize2 } from "lucide-react";
import { useFullscreenToggle } from "../lib/fullscreen";

/** Kompyuterdagi Telegram'da: to'liq ekranga o'tish va qaytish tugmasi (eski Telegram'da ko'rinmaydi) */
export function FullscreenToggle() {
  const fs = useFullscreenToggle();
  if (!fs.available) return null;
  const Icon = fs.isFullscreen ? Minimize2 : Maximize2;
  return (
    <div className="flex shrink-0 justify-end px-4 pt-1" data-testid="fullscreen-toggle">
      <button
        type="button"
        onClick={fs.toggle}
        aria-pressed={fs.isFullscreen}
        className="tap flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand"
      >
        <Icon size={18} aria-hidden />
        {fs.isFullscreen ? "Oynaga qaytish" : "To'liq ekran"}
      </button>
    </div>
  );
}
