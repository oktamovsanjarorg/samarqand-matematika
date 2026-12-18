import type { Page } from "@playwright/test";
import { signInitData } from "@samarqand/shared/server";

type Theme = "light" | "dark";

export interface TgUser {
  id: number;
  first_name: string;
  username?: string;
}

/** Brauzer testlari uchun Telegram ID oralig'i: API e2e testlari bilan to'qnashmaydi, teardown shu oraliqni tozalaydi */
export const E2E_TG_MIN = 8_000_000_000;
export const E2E_TG_MAX = 8_900_000_000;
/** Brauzer testlari yaratgan kurslar nomi shu bilan boshlanadi: teardown ularni o'chiradi */
export const E2E_PREFIX = "E2E ";
export const newTgId = () => E2E_TG_MIN + Math.floor(Math.random() * (E2E_TG_MAX - E2E_TG_MIN));

function botToken(): string {
  const token = process.env.BOT_TOKEN;
  if (!token) throw new Error("BOT_TOKEN kerak (.env)");
  return token;
}

/** Telegram Desktop/Android tungi mavzusi ranglari (themeParams) */
const DARK_THEME = {
  bg_color: "#17212b",
  secondary_bg_color: "#232e3c",
  section_bg_color: "#17212b",
  text_color: "#f5f5f5",
  hint_color: "#708499",
  link_color: "#6ab3f3",
  destructive_text_color: "#ec3942",
};

/**
 * Mini App'ni Telegram ichidagidek ochadi: telegram-web-app.js o'rniga imzolangan initData'li stub.
 * Haqiqiy Telegram skripti tarmoqdan yuklanmaydi.
 */
export async function openAsTelegram(
  page: Page,
  user: TgUser,
  path = "/",
  /** scriptDelayMs (T-365): haqiqiy Telegram'dagidek initData va mavzu manzilda (#) ham bor, skript shuncha kechikadi */
  opts: Theme | { theme?: Theme; scriptDelayMs?: number; oldClient?: boolean; platform?: string } = "light",
) {
  const {
    theme = "light",
    scriptDelayMs = null,
    oldClient = false,
    platform = "unknown",
  } = typeof opts === "string" ? { theme: opts } : opts;
  const initData = signInitData(
    { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify(user) },
    botToken(),
  );
  const stub = `window.Telegram = { WebApp: {
    initData: ${JSON.stringify(initData)}, colorScheme: ${JSON.stringify(theme)},
    themeParams: ${JSON.stringify(theme === "dark" ? DARK_THEME : {})},
    ready() {}, expand() {},
    setHeaderColor(c) { (window.__tgColors ||= []).push("header " + c); },
    setBackgroundColor(c) { (window.__tgColors ||= []).push("bg " + c); },
    setBottomBarColor(c) { (window.__tgColors ||= []).push("bar " + c); },
    disableVerticalSwipes() { window.__swipesOff = true; },
    isVersionAtLeast() { return ${!oldClient}; },
    platform: ${JSON.stringify(platform)}, isFullscreen: false, __on: {},
    onEvent(e, cb) { (this.__on[e] ||= []).push(cb); },
    offEvent(e, cb) { this.__on[e] = (this.__on[e] || []).filter((f) => f !== cb); },
    requestFullscreen() { this.isFullscreen = true; (this.__on.fullscreenChanged || []).forEach((f) => f()); },
    exitFullscreen() { this.isFullscreen = false; (this.__on.fullscreenChanged || []).forEach((f) => f()); },
    BackButton: { show() {}, hide() {}, onClick() {}, offClick() {} },
    requestContact(cb) { window.__contactRequested = true; if (cb) cb(true); },
    openLink(url) { window.__openedLink = url; },
    openTelegramLink(url) { window.__openedTg = url; },
  } };`;
  await page.route("**/assets/telegram-web-app-*.js", async (r) => {
    if (scriptDelayMs !== null) await new Promise((done) => setTimeout(done, scriptDelayMs));
    await r.fulfill({ contentType: "text/javascript", body: stub });
  });
  const params = new URLSearchParams({
    tgWebAppData: initData,
    tgWebAppThemeParams: JSON.stringify(theme === "dark" ? DARK_THEME : {}),
  });
  await page.goto(`http://127.0.0.1:5190${path}${scriptDelayMs === null ? "" : `#${params.toString()}`}`, {
    waitUntil: scriptDelayMs === null ? "load" : "commit",
  });
}

/** R-03: "Mashq" tabi bazadagi kontentga bog'liq; testda kirish javobidagi belgi aniq beriladi */
export async function setHasPractice(page: Page, value: boolean) {
  await page.route("**/api/auth/telegram", async (route) => {
    const res = await route.fetch();
    const json = (await res.json()) as { profile?: { hasPractice: boolean } };
    if (json.profile) json.profile.hasPractice = value;
    await route.fulfill({ response: res, json });
  });
}

/** T-370: Telegram panelni to'g'ridan-to'g'ri ochadi (xodimning "Panel" tugmasi): initData va mavzu manzilda (#) */
export async function openPanelAsTelegram(page: Page, user: TgUser, theme: Theme = "light") {
  const initData = signInitData(
    { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify(user) },
    botToken(),
  );
  const light = { bg_color: "#ffffff", secondary_bg_color: "#efeff4" };
  const hash = new URLSearchParams({
    tgWebAppData: initData,
    tgWebAppVersion: "8.0",
    tgWebAppPlatform: "android",
    tgWebAppThemeParams: JSON.stringify(theme === "dark" ? DARK_THEME : light),
  });
  await page.goto(`http://127.0.0.1:5191/admin/login#${hash.toString()}`, { waitUntil: "commit" });
}
