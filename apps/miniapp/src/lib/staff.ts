/**
 * T-158: ustoz yoki yordamchi Mini App'ni ochsa, to'g'ridan-to'g'ri admin panel ochiladi.
 * initData hash'da beriladi (serverga va loglarga tushmaydi), panel uni admin tokenga almashtiradi.
 * T-168: xodim har doim admin panelga o'tadi; boshqa rol ko'rinishini o'sha yerdan ochadi (T-351, view.ts).
 */
export function adminLoginUrl(initData: string, base = import.meta.env.VITE_ADMIN_URL ?? "/admin") {
  const hash = new URLSearchParams({ tg: initData, ...splashHandoff() });
  return `${base.replace(/\/$/, "")}/login#${hash.toString()}`;
}

declare global {
  interface Window {
    __splashAt?: number;
  }
}

/**
 * T-367, T-369: panel shu ekranni davom ettiradi: logotip boshidan chizilmaydi. Panel Telegram rejimida ochiladi.
 * at: chizish boshlangan vaqt, scheme: light yoki dark, bg: Telegram fon rangi ("r g b")
 */
function splashHandoff(): Record<string, string> {
  const css = getComputedStyle(document.documentElement);
  return {
    at: String(window.__splashAt ?? Date.now()),
    scheme: document.documentElement.dataset.scheme ?? "light",
    bg: css.getPropertyValue("--c-surface").trim(),
  };
}

/** T-351: ko'rinishdan qaytish: panel sessiyasi shu brauzerda saqlangan */
export const adminHomeUrl = (base = import.meta.env.VITE_ADMIN_URL ?? "/admin") =>
  `${base.replace(/\/$/, "")}/`;
