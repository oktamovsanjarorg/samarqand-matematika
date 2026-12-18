/**
 * T-391: panel Telegram ichida ochilganda telefonda butun ekran rejimi. Telegram paneli va bizning sarlavha
 * ikki qavat bo'lmaydi: sarlavha Telegram tugmalari qatoriga tushadi (index.css, html[data-tg-full]).
 * Joylar --tg-safe-area-inset-top va --tg-content-safe-area-inset-top dan (telegram-web-app.js o'zi qo'yadi).
 * Kompyuter va brauzerda hech narsa o'zgarmaydi.
 */
import { SECTION, SURFACE } from "@samarqand/ui-tokens/chrome";

interface TgWebApp {
  initData: string;
  platform?: string;
  ready(): void;
  expand(): void;
  isVersionAtLeast?(v: string): boolean;
  /** Bot API 7.7+ */
  disableVerticalSwipes?(): void;
  /** Bot API 8.0+ */
  requestFullscreen?(): void;
  exitFullscreen?(): void;
  isFullscreen?: boolean;
  onEvent?(event: "fullscreenChanged" | "fullscreenFailed", cb: () => void): void;
  offEvent?(event: "fullscreenChanged" | "fullscreenFailed", cb: () => void): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  /** Bot API 7.10+ */
  setBottomBarColor?(color: string): void;
}

/** Kompyuterda to'liq ekran tugmasi uchun (@samarqand/ui FullscreenToggle) */
export const tgApp: TgWebApp | undefined =
  typeof window !== "undefined" && window.Telegram?.WebApp?.initData ? window.Telegram.WebApp : undefined;

declare global {
  interface Window {
    Telegram?: { WebApp: TgWebApp };
  }
}

/**
 * Panel fonlari (ui-tokens/tokens.css): sarlavha --c-section, sahifa --c-surface (och ko'k). T-392: Telegram mavzusidan
 * olinmaydi, tungi Telegram'da ham panel atrofida to'q ramka qolmaydi
 */
export const CHROME = { header: SECTION, background: SURFACE } as const;
const PHONES = new Set(["android", "android_x", "ios"]);

/** Telefonda va Bot API 8.0+ bo'lsagina butun ekran so'raladi */
export function wantsFullscreen(tg: Pick<TgWebApp, "platform" | "isVersionAtLeast">): boolean {
  return PHONES.has(tg.platform ?? "") && atLeast(tg, "8.0");
}

const atLeast = (tg: Pick<TgWebApp, "isVersionAtLeast">, v: string) => tg.isVersionAtLeast?.(v) === true;

function paintChrome(tg: TgWebApp) {
  if (!atLeast(tg, "6.9")) return;
  tg.setHeaderColor?.(CHROME.header);
  tg.setBackgroundColor?.(CHROME.background);
  if (atLeast(tg, "7.10")) tg.setBottomBarColor?.(CHROME.background);
}

/** Butun ekranda html[data-tg-full]: sarlavha Telegram tugmalari qatoriga, menyu pastki panelga o'tadi */
export function syncFullscreen(
  tg: Pick<TgWebApp, "isFullscreen">,
  root: HTMLElement = document.documentElement,
) {
  if (tg.isFullscreen) root.dataset.tgFull = "1";
  else delete root.dataset.tgFull;
}

export function initTelegram(tg: TgWebApp | undefined = window.Telegram?.WebApp): void {
  if (!tg?.initData) return;
  tg.ready();
  tg.expand();
  paintChrome(tg);
  if (atLeast(tg, "7.7")) tg.disableVerticalSwipes?.();
  // Kompyuterda ham: foydalanuvchi tugma bilan to'liq ekranga o'tsa, sarlavha Telegram tugmalari qatoriga tushadi
  tg.onEvent?.("fullscreenChanged", () => syncFullscreen(tg));
  if (!wantsFullscreen(tg)) return;
  tg.requestFullscreen?.();
  syncFullscreen(tg);
}
