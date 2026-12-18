/** telegram-web-app.js beradigan window.Telegram.WebApp ustidan yupqa, tiplangan qatlam */

import { SURFACE } from "@samarqand/ui-tokens/chrome";

type TgEvent = "themeChanged" | "activated" | "deactivated" | "fullscreenChanged" | "fullscreenFailed";

export interface TgWebApp {
  initData: string;
  /** android, ios, tdesktop, weba ... (T-190: xato xabarida) */
  platform?: string;
  version?: string;
  ready(): void;
  expand(): void;
  /** Bot API 7.7+: pastga surganda Telegram oynani yig'maydi (pastki menyu sakramaydi) */
  disableVerticalSwipes?(): void;
  setHeaderColor(color: string): void;
  setBackgroundColor(color: string): void;
  /** Bot API 7.10+: pastki panel (MainButton atrofi) */
  setBottomBarColor?(color: string): void;
  isVersionAtLeast?(v: string): boolean;
  /** activated/deactivated, fullscreenChanged: Bot API 8.0+ (T-193) */
  onEvent(event: TgEvent, cb: () => void): void;
  offEvent?(event: TgEvent, cb: () => void): void;
  /** Bot API 8.0+: to'liq ekran (kompyuterda kichik oyna o'rniga) */
  isFullscreen?: boolean;
  requestFullscreen?(): void;
  exitFullscreen?(): void;
  /** Bot API 6.1+: tepadagi "orqaga" tugmasi */
  BackButton?: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  /** Bot API 6.9+: raqamni botga ulashish oynasi. Raqam botga xabar bo'lib boradi */
  requestContact?(cb?: (shared: boolean) => void): void;
  openLink?(url: string): void;
  /** t.me havolasini Telegram ichida ochadi (ulashish oynasi) */
  openTelegramLink?(url: string): void;
}

declare global {
  interface Window {
    Telegram?: { WebApp: TgWebApp };
  }
}

export const tg: TgWebApp | undefined = window.Telegram?.WebApp;

/** Telegram ichida ochilganmi (initData bo'sh bo'lmasa) */
export const isInTelegram = Boolean(tg?.initData);

/**
 * T-392: ilova ranglari ilovaniki, Telegram mavzusidan hech narsa olinmaydi: tungi Telegram'da ham fon och ko'k, matn
 * to'q (ui-tokens/tokens.css). Telegram'ning tepa, orqa va pastki paneli ham shu rangda, aks holda ilova atrofida to'q
 * ramka qoladi. Rang tokens.css'dagi --c-surface (ui-tokens/chrome.js).
 */
export const CHROME = SURFACE;

/** Telegram paneli ranglari. Eski Telegram (6.9 dan past) tepa panelga aniq rang qabul qilmaydi */
export function paintChrome(app: TgWebApp | undefined = tg) {
  if (!app?.isVersionAtLeast?.("6.1")) return;
  if (app.isVersionAtLeast("6.9")) app.setHeaderColor(CHROME);
  app.setBackgroundColor(CHROME);
  if (app.isVersionAtLeast("7.10")) app.setBottomBarColor?.(CHROME);
}

export function initTelegram() {
  if (!tg) return;
  paintChrome();
  tg.ready();
  tg.expand();
  if (tg.isVersionAtLeast?.("7.7")) tg.disableVerticalSwipes?.();
  // Mavzu almashganda Telegram panel rangini o'ziga qaytarishi mumkin: qayta bo'yaladi
  tg.onEvent("themeChanged", () => paintChrome());
}

/** Telegram'dan initData; brauzerda lokal sinash uchun VITE_DEV_INIT_DATA (pnpm dev:init-data) */
export function getInitData(): string {
  return tg?.initData || (import.meta.env.DEV ? (import.meta.env.VITE_DEV_INIT_DATA ?? "") : "");
}
