import { useEffect, useState } from "react";

/** Kompyuter mijozlari: Telegram Desktop, macOS va brauzerdagi Telegram. Telefonda majburlanmaydi */
const DESKTOP = new Set(["tdesktop", "macos", "weba", "webk", "web", "unigram"]);

/** Telegram.WebApp ning to'liq ekranga tegishli qismi (Mini App va admin paneli o'z tiplarini beradi) */
export interface FullscreenApp {
  platform?: string;
  isFullscreen?: boolean;
  isVersionAtLeast?(v: string): boolean;
  requestFullscreen?(): void;
  exitFullscreen?(): void;
  onEvent?(event: "fullscreenChanged" | "fullscreenFailed", cb: () => void): void;
  offEvent?(event: "fullscreenChanged" | "fullscreenFailed", cb: () => void): void;
}
type App = FullscreenApp;

/** Kompyuterda va Bot API 8.0+ da to'liq ekran tugmasi ko'rsatiladi (eski Telegram'da yo'q) */
export const canFullscreen = (app: App | undefined): app is App =>
  !!app && DESKTOP.has(app.platform ?? "") && app.isVersionAtLeast?.("8.0") === true;

/** Tugma bosilganda nima qilinadi: to'liq ekranda bo'lsa chiqadi, bo'lmasa kiradi */
export function toggleFullscreen(app: App | undefined) {
  if (!canFullscreen(app)) return;
  if (app.isFullscreen) app.exitFullscreen?.();
  else app.requestFullscreen?.();
}

/**
 * Kompyuterda Mini App tor oynada ochiladi. Shu hook to'liq ekranga o'tish va qaytishni beradi
 * (fullscreenChanged hodisasi bilan holat yangilanadi). Safe area Telegram CSS o'zgaruvchilari orqali (preset.js).
 */
export function useFullscreenToggle(app: App | undefined) {
  const [, rerender] = useState(0);
  useEffect(() => {
    if (!app || !canFullscreen(app)) return;
    const sync = () => rerender((n) => n + 1);
    app.onEvent?.("fullscreenChanged", sync);
    app.onEvent?.("fullscreenFailed", sync);
    return () => {
      app.offEvent?.("fullscreenChanged", sync);
      app.offEvent?.("fullscreenFailed", sync);
    };
  }, [app]);
  return {
    available: canFullscreen(app),
    isFullscreen: app?.isFullscreen === true,
    toggle: () => toggleFullscreen(app),
  };
}
