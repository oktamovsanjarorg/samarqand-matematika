import { useFullscreenToggle, type FullscreenApp } from "./fullscreen";

const ICON = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const Maximize = () => (
  <svg {...ICON}>
    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
  </svg>
);
const Minimize = () => (
  <svg {...ICON}>
    <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
  </svg>
);

/** Kompyuterdagi Telegram'da: to'liq ekranga o'tish va qaytish tugmasi (eski Telegram'da ko'rinmaydi) */
export function FullscreenToggle({ app }: { app: FullscreenApp | undefined }) {
  const fs = useFullscreenToggle(app);
  if (!fs.available) return null;
  return (
    <div className="flex shrink-0 justify-end px-4 pt-1" data-testid="fullscreen-toggle">
      <button
        type="button"
        onClick={fs.toggle}
        aria-pressed={fs.isFullscreen}
        className="tap flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand"
      >
        {fs.isFullscreen ? <Minimize /> : <Maximize />}
        {fs.isFullscreen ? "Oynaga qaytish" : "To'liq ekran"}
      </button>
    </div>
  );
}
