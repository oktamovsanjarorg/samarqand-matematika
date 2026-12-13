import { expect, test } from "@playwright/test";
import { E2E_OWNER } from "../playwright.config";
import { violations } from "./axe";
import { newTgId, openAsTelegram, openPanelAsTelegram } from "./telegram";

test("T-158, T-168, BR-A06: ustoz Mini App'ni ochsa to'g'ridan-to'g'ri admin panel, o'quvchi ko'rinishi yo'q", async ({
  page,
}) => {
  await openAsTelegram(page, { id: newTgId(), first_name: "Ustoz", username: E2E_OWNER });
  await expect(page).toHaveURL(/127\.0\.0\.1:5191\/admin\/?$/);
  // initData manzil satrida qolmaydi
  expect(page.url()).not.toContain("tg=");
  await page.getByRole("button", { name: "Menyu", exact: true }).click();
  // T-209: "AI yordamchi" pastki panelda ham bor: ochilgan menyu ichida tekshiriladi
  const menu = page.getByRole("navigation", { name: "Boʻlimlar" });
  await expect(menu.getByRole("link", { name: "AI yordamchi" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Oʻquvchi koʻrinishi" })).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/miniapp-staff-admin.png" });
});

test("T-168, BR-A06: ?view=student bilan ochilsa ham xodim admin panelga o'tadi", async ({ page }) => {
  await openAsTelegram(page, { id: newTgId(), first_name: "Ustoz", username: E2E_OWNER }, "/?view=student");
  await expect(page).toHaveURL(/127\.0\.0\.1:5191\/admin\/?$/);
});

test("T-158: o'quvchi Mini App'da qoladi, admin panelga yo'naltirilmaydi", async ({ page }) => {
  await openAsTelegram(page, { id: newTgId(), first_name: "Oddiy" });
  // Yangi o'quvchi ro'yxatdan o'tish sahifasini ko'radi
  await expect(page.getByRole("heading").first()).toBeVisible();
  await page.waitForTimeout(1000);
  expect(page.url()).toContain("127.0.0.1:5190");
});

test("T-158: admin panel bot havolasisiz, faqat soxta initData bilan ochilmaydi", async ({ page }) => {
  await page.goto("http://127.0.0.1:5191/admin/login#tg=query_id%3Dx%26user%3D%257B%257D%26hash%3Dabc");
  await expect(page.getByText("Kirib boʻlmadi")).toBeVisible();
  // Rad etilgan initData ham manzil satrida (tarix, skrinshot) qolmaydi
  expect(page.url()).not.toContain("tg=");
});

test("T-366: panelga kirgan ustozda Mini App yuklanmaydi va logotip chizilmaydi: darhol panelga o'tadi", async ({
  page,
}) => {
  const id = newTgId();
  const events: string[] = [];
  await page.exposeFunction("seen", (e: string) => void events.push(e));
  await page.addInitScript((tg) => {
    localStorage.setItem("samarqand-staff-tg", String(tg));
    Object.assign(window, {
      TelegramWebviewProxy: {
        postEvent: (t: string) => (window as unknown as { seen(e: string): void }).seen(t),
      },
    });
  }, id);
  const requests: string[] = [];
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  // Prod'da panel shu manzilda; bu yerda faqat o'tish tekshiriladi
  await page.route("**/admin/login", (r) => r.fulfill({ contentType: "text/html", body: "<p>panel</p>" }));
  const user = { id, first_name: "Ustoz", username: E2E_OWNER };
  await openAsTelegram(page, user, "/", { scriptDelayMs: 3000 }).catch(() => undefined);
  await expect(page).toHaveURL(/127\.0\.0\.1:5190\/admin\/login#tg=/);
  await expect(page.getByText("panel")).toBeVisible();
  expect(requests).not.toContain("/api/auth/telegram");
  expect(events).toEqual([
    "web_app_ready",
    "web_app_expand",
    "web_app_setup_swipe_behavior",
    "web_app_set_background_color",
    "web_app_set_header_color",
  ]);

  // Shu telefondagi boshqa akkaunt (o'quvchi) panelga yuborilmaydi
  await openAsTelegram(page, { id: newTgId(), first_name: "Oddiy" }, "/?a=2", { scriptDelayMs: 0 });
  await expect(page.getByRole("heading", { name: "Xush kelibsiz!" })).toBeVisible();
});

test("T-366: panelga kirish paytida bitta logotip ekrani turadi, kirgan xodim eslab qolinadi", async ({
  page,
}) => {
  await page.route("**/api/auth/admin-telegram", async (r) => {
    await new Promise((done) => setTimeout(done, 1500));
    await r.continue();
  });
  const id = newTgId();
  await openAsTelegram(page, { id, first_name: "Ustoz", username: E2E_OWNER });
  await expect(page).toHaveURL(/5191\/admin\/login/);
  await expect(page.locator("#splash")).toBeVisible();
  await page.waitForTimeout(900);
  await expect(page.locator("#splash")).toBeVisible();
  await expect(page.locator("#root img")).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-login-splash.png" });
  await expect(page.getByRole("button", { name: "Menyu", exact: true })).toBeVisible();
  await expect(page.locator("#splash")).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("samarqand-staff-tg"))).toBe(String(id));
});

test("T-366: xodimlikdan chiqarilgan odam panelda qolib ketmaydi, Mini App'ga qaytadi", async ({ page }) => {
  await page.goto("http://127.0.0.1:5191/admin/login");
  await page.evaluate(() => localStorage.setItem("samarqand-staff-tg", "1"));
  await page.route("http://127.0.0.1:5191/", (r) =>
    r.fulfill({ contentType: "text/html", body: "<p>ilova</p>" }),
  );
  await page.goto("http://127.0.0.1:5191/admin/login?x#tg=user%3D%257B%257D%26hash%3Dabc");
  await expect(page.getByText("ilova")).toBeVisible();
  expect(page.url()).toContain("#tgWebAppData=");
  expect(await page.evaluate(() => localStorage.getItem("samarqand-staff-tg"))).toBeNull();
});

test("T-367, T-369: tungi mavzuda panel ham tungi: logotip shu fonda davom etadi, panel oqqa o'tmaydi", async ({
  page,
}) => {
  await page.route("**/api/auth/admin-telegram", async (r) => {
    await new Promise((done) => setTimeout(done, 1500));
    await r.continue();
  });
  await openAsTelegram(page, { id: newTgId(), first_name: "Ustoz", username: E2E_OWNER }, "/", {
    theme: "dark",
    scriptDelayMs: 0,
  });
  await expect(page).toHaveURL(/5191\/admin\/login/);
  const splash = page.locator("#splash");
  // Fon Telegram mavzusidan olinmaydi: tokens.css tungi --c-surface
  await expect(splash).toHaveCSS("background-color", "rgb(17, 20, 24)");
  const delay = await splash
    .locator("path")
    .first()
    .evaluate((el) => getComputedStyle(el).animationDelay);
  expect(Number.parseFloat(delay)).toBeLessThan(0);
  await page.screenshot({ path: "e2e/.results/admin-login-splash-dark.png" });
  await expect(page.getByRole("button", { name: "Menyu", exact: true })).toBeVisible();
  await expect(splash).toBeHidden();
  // T-369: panel ham Telegram rejimida qoladi, axe tungi ranglarda ham toza
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "dark");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(17, 20, 24)");
  await page.screenshot({ path: "e2e/.results/admin-dark.png" });
  expect(await violations(page, "admin-dark")).toEqual([]);
  // Keyingi safar bot havolasi bilan ochilsa ham tungi
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-scheme", "dark");
});

for (const [theme, bg] of [
  ["dark", "rgb(17, 20, 24)"],
  ["light", "rgb(243, 244, 246)"],
] as const)
  test(`T-370: xodim Telegram'da panelni bitta sahifa bilan ochadi, boshidan oxirigacha bitta fonda (${theme})`, async ({
    page,
  }) => {
    const pages: string[] = [];
    page.on("request", (r) => r.isNavigationRequest() && pages.push(new URL(r.url()).pathname));
    const events: string[] = [];
    await page.exposeFunction("seen", (e: string) => void events.push(e));
    // Har kadrda fon yoziladi: oraliqda boshqa rang chaqnamasin
    await page.addInitScript(() => {
      const w = window as unknown as { seen(e: string): void; colors: string[] };
      Object.assign(window, { TelegramWebviewProxy: { postEvent: (t: string) => w.seen(t) } });
      w.colors = [];
      const look = () => {
        const s = document.getElementById("splash");
        const on = s && !s.classList.contains("done") ? s : document.body;
        const c = on && getComputedStyle(on).backgroundColor;
        if (c && w.colors.at(-1) !== c) w.colors.push(c);
        requestAnimationFrame(look);
      };
      document.addEventListener("readystatechange", () => requestAnimationFrame(look), { once: true });
    });
    await openPanelAsTelegram(page, { id: newTgId(), first_name: "Ustoz", username: E2E_OWNER }, theme);
    await expect(page.getByRole("button", { name: "Menyu", exact: true })).toBeVisible();
    await expect(page.locator("#splash")).toBeHidden();
    expect(pages).toEqual(["/admin/login"]);
    expect(await page.evaluate(() => (window as unknown as { colors: string[] }).colors)).toEqual([bg]);
    expect(events).toContain("web_app_expand");
    expect(page.url()).not.toContain("tgWebAppData");
  });

test("T-370: xodim bo'lmagan odam eski Panel tugmasini bossa Mini App ochiladi", async ({ page }) => {
  await page.route("http://127.0.0.1:5191/", (r) =>
    r.fulfill({ contentType: "text/html", body: "<p>ilova</p>" }),
  );
  await openPanelAsTelegram(page, { id: newTgId(), first_name: "Oddiy" });
  await expect(page.getByText("ilova")).toBeVisible();
  expect(page.url()).toContain("#tgWebAppData=");
});
