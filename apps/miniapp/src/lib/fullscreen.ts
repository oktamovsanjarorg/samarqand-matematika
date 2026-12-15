import { useEffect, useState } from "react";
import { tg, type TgWebApp } from "./telegram";

/** Kompyuter mijozlari: Telegram Desktop, macOS va brauzerdagi Telegram */
const DESKTOP = new Set(["tdesktop", "macos", "weba", "webk", "web", "unigram"]);
const HIDDEN = "skd.expand.hidden";

type App = Pick<TgWebApp, "platform" | "isVersionAtLeast" | "isFullscreen" | "requestFullscreen"> &
  Partial<Pick<TgWebApp, "onEvent" | "offEvent">>;

/** Kompyuterda, Bot API 8.0+ va hali kichik oynada: «Kengaytirish» taklif qilinadi */
export const canExpand = (app: App | undefined): app is App =>
  !!app && DESKTOP.has(app.platform ?? "") && app.isVersionAtLeast?.("8.0") === true && !app.isFullscreen;

function hiddenBefore() {
  try {
    return localStorage.getItem(HIDDEN) === "1";
  } catch {
    return false;
  }
}

/**
 * Mini App kompyuterda tor oynada ochiladi va Telegram kattalashtirish tugmasini ko'rsatmaydi. Shu hook
 * to'liq ekranga o'tishni beradi. Foydalanuvchi yopsa, shu qurilmada qayta chiqmaydi.
 */
export function useExpandOffer(app: App | undefined = tg) {
  const [, rerender] = useState(0);
  const [hidden, setHidden] = useState(hiddenBefore);
  useEffect(() => {
    if (!app || !canExpand(app)) return;
    const sync = () => rerender((n) => n + 1);
    app.onEvent?.("fullscreenChanged", sync);
    return () => app.offEvent?.("fullscreenChanged", sync);
  }, [app]);
  const hide = () => {
    setHidden(true);
    try {
      localStorage.setItem(HIDDEN, "1");
    } catch {
      // saqlab bo'lmasa: faqat shu ochilishda yashiriladi
    }
  };
  return { show: !hidden && canExpand(app), expand: () => app?.requestFullscreen?.(), hide };
}
