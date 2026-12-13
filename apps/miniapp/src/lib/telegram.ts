/** telegram-web-app.js beradigan window.Telegram.WebApp ustidan yupqa, tiplangan qatlam */

interface TgWebApp {
  initData: string;
  /** android, ios, tdesktop, weba ... (T-190: xato xabarida) */
  platform?: string;
  version?: string;
  colorScheme: "light" | "dark";
  ready(): void;
  expand(): void;
  /** Bot API 7.7+: pastga surganda Telegram oynani yig'maydi (pastki menyu sakramaydi) */
  disableVerticalSwipes?(): void;
  setHeaderColor(color: string): void;
  setBackgroundColor(color: string): void;
  isVersionAtLeast?(v: string): boolean;
  /** activated/deactivated: Bot API 8.0+ (T-193) */
  onEvent(event: "themeChanged" | "activated" | "deactivated", cb: () => void): void;
  offEvent?(event: "themeChanged" | "activated" | "deactivated", cb: () => void): void;
  /** Bot API 6.1+: tepadagi "orqaga" tugmasi */
  BackButton?: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  /** Bot API 6.9+: raqamni botga ulashish oynasi. Raqam botga xabar bo'lib boradi */
  requestContact?(cb?: (shared: boolean) => void): void;
  openLink?(url: string): void;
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
 * Ilova ranglari ilovaniki, o'quvchining Telegram mavzusidan olinmaydi (ui-tokens/tokens.css). Telegram'dan faqat
 * kunduzgi/tungi rejim olinadi. Telegram paneli ilova foniga ulanib ketishi uchun page tokens.css'dagi --c-surface bilan
 * bir xil bo'lishi shart.
 */
const CHROME = { light: "#f3f4f6", dark: "#111418" } as const;

function applyTheme() {
  const scheme = tg?.colorScheme === "dark" ? "dark" : "light";
  document.documentElement.dataset.scheme = scheme;
  // Tepa panelga aniq rang berish 6.9 dan; eskisida Telegram mavzusidagi rang qoladi
  if (tg?.isVersionAtLeast?.("6.1")) {
    tg.setHeaderColor(tg.isVersionAtLeast("6.9") ? CHROME[scheme] : "secondary_bg_color");
    tg.setBackgroundColor(CHROME[scheme]);
  }
}

export function initTelegram() {
  applyTheme();
  if (!tg) return;
  tg.ready();
  tg.expand();
  if (tg.isVersionAtLeast?.("7.7")) tg.disableVerticalSwipes?.();
  tg.onEvent("themeChanged", applyTheme);
}

/** Telegram'dan initData; brauzerda lokal sinash uchun VITE_DEV_INIT_DATA (pnpm dev:init-data) */
export function getInitData(): string {
  return tg?.initData || (import.meta.env.DEV ? (import.meta.env.VITE_DEV_INIT_DATA ?? "") : "");
}
