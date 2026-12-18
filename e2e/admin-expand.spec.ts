import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { adminLink } from "./api";

const isFull = () =>
  (window as unknown as { Telegram: { WebApp: { isFullscreen: boolean } } }).Telegram.WebApp.isFullscreen;

/** Admin panelni Telegram ichidagidek ochadi (telegram-web-app.js o'rniga stub) */
async function openAdmin(page: Page, request: APIRequestContext, platform: string, oldClient = false) {
  const stub = `window.Telegram = { WebApp: {
    initData: "x", platform: ${JSON.stringify(platform)}, isFullscreen: false, __on: {},
    ready() {}, expand() {}, isVersionAtLeast() { return ${!oldClient}; },
    onEvent(e, cb) { (this.__on[e] ||= []).push(cb); },
    offEvent(e, cb) { this.__on[e] = (this.__on[e] || []).filter((f) => f !== cb); },
    requestFullscreen() { this.isFullscreen = true; (this.__on.fullscreenChanged || []).forEach((f) => f()); },
    exitFullscreen() { this.isFullscreen = false; (this.__on.fullscreenChanged || []).forEach((f) => f()); },
  } };`;
  await page.unrouteAll();
  await page.route("**/assets/telegram-web-app-*.js", (r) =>
    r.fulfill({ contentType: "text/javascript", body: stub }),
  );
  await page.goto(await adminLink(request)); // havola bir martalik
}

test("admin panel: kompyuterdagi Telegram'da to'liq ekran tugmasi kiradi va qaytadi; telefon va eski Telegram'da yo'q", async ({
  page,
  request,
}) => {
  const bar = page.getByTestId("fullscreen-toggle");

  await page.setViewportSize({ width: 1440, height: 900 });
  await openAdmin(page, request, "tdesktop");
  await expect(bar).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-fullscreen-1440.png" });
  await bar.getByRole("button", { name: "To'liq ekran" }).click();
  await expect.poll(() => page.evaluate(isFull)).toBe(true);
  await expect(bar.getByRole("button", { name: "Oynaga qaytish" })).toBeVisible();
  await bar.getByRole("button", { name: "Oynaga qaytish" }).click();
  await expect.poll(() => page.evaluate(isFull)).toBe(false);

  await page.setViewportSize({ width: 420, height: 800 });
  await openAdmin(page, request, "tdesktop");
  await expect(bar).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-fullscreen-420.png" });

  await openAdmin(page, request, "android");
  await expect(page.getByRole("navigation", { name: "Pastki menyu" })).toBeVisible();
  await expect(bar).toHaveCount(0);

  await openAdmin(page, request, "tdesktop", true);
  await expect(page.getByRole("navigation", { name: "Pastki menyu" })).toBeVisible();
  await expect(bar).toHaveCount(0);
});
