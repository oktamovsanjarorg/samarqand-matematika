import { expect, test } from "@playwright/test";
import { adminHeaders, createStudent, loginAdmin } from "./api";
import { newTgId, openAsTelegram } from "./telegram";

test("T-365: skriptlar kelguncha logotip chiziladi, kirish bitta so'rovda oldindan ketadi, keyin ekran ochiladi", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Splash Oquvchi", phone: "998901112365" });
  const logins: number[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/auth/telegram")) logins.push(Date.now());
  });
  const started = Date.now();
  await openAsTelegram(page, { id: s.tg, first_name: "Splash" }, "/", { scriptDelayMs: 2500 });
  const splash = page.locator("#splash");
  await expect(splash).toBeVisible();
  // Chiziladi, tayyor rasm emas: chiziqda 1 → 0 animatsiyasi bor. Vaqtga emas, animatsiyaning o'ziga qaraladi:
  // sahifa sekin ochilsa 0.9 s animatsiya tekshiruvgacha tugab qolardi (T-365 flaky)
  const line = splash.locator("path").first();
  const draw = await line.evaluate((el) =>
    el.getAnimations().map((a) => ({
      name: (a as CSSAnimation).animationName,
      duration: Number(a.effect?.getTiming().duration),
      from: Number.parseFloat(String((a.effect as KeyframeEffect).getKeyframes()[0]?.strokeDashoffset)),
    })),
  );
  expect(draw).toContainEqual({ name: "splash-draw", duration: 900, from: 1 });
  await page.screenshot({ path: "e2e/.results/splash-start.png" });
  const offset = () => line.evaluate((el) => Number.parseFloat(getComputedStyle(el).strokeDashoffset));
  await expect.poll(offset, { intervals: [30] }).toBe(0);
  await page.screenshot({ path: "e2e/.results/splash-drawing.png" });
  // Kirish telegram.org skriptini kutmadi
  await expect.poll(() => logins.length).toBe(1);
  expect((logins[0] ?? 0) - started).toBeLessThan(2000);
  await page.waitForTimeout(900);
  await page.screenshot({ path: "e2e/.results/splash-drawn.png" });

  await expect(page.getByRole("navigation", { name: "Pastki menyu" })).toBeVisible();
  await expect(splash).toBeHidden();
  expect(logins).toHaveLength(1);
});

test("T-392, T-365: tungi Telegram'da ham yuklanish ekrani va ilova och ko'k; erta kirish yetmasa ilova o'zi kiradi", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/auth/telegram", (r) => (++calls === 1 ? r.abort() : r.continue()));
  await openAsTelegram(page, { id: newTgId(), first_name: "Tun" }, "/", {
    theme: "dark",
    scriptDelayMs: 1500,
  });
  const splash = page.locator("#splash");
  // Fon Telegram mavzusidan olinmaydi: tokens.css --c-surface
  await expect(splash).toHaveCSS("background-color", "rgb(230, 240, 250)");
  await page.waitForTimeout(1100);
  await page.screenshot({ path: "e2e/.results/splash-tg-dark.png" });
  // Yangi odam: onboarding ochiladi
  await expect(page.getByRole("button").first()).toBeVisible();
  await expect(splash).toBeHidden();
  expect(calls).toBe(2);
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(230, 240, 250)");
  await expect(page.locator("body")).toHaveCSS("color", "rgb(17, 24, 39)");
  // Telegram'ning tepa, orqa va pastki paneli ham och ko'k: ilova atrofida to'q ramka yo'q
  const colors = await page.evaluate(() => (window as unknown as { __tgColors?: string[] }).__tgColors ?? []);
  expect(colors).toEqual(expect.arrayContaining(["header #e6f0fa", "bg #e6f0fa", "bar #e6f0fa"]));
  await page.screenshot({ path: "e2e/.results/onboarding-tg-dark.png" });
});

test("T-365: admin panelda ham logotip chiziladi va sahifa ochilgach yo'qoladi", async ({
  page,
  request,
}) => {
  await adminHeaders(request);
  await loginAdmin(page, request);
  await page.route("**/src/main.tsx*", async (r) => {
    await new Promise((done) => setTimeout(done, 1200));
    await r.continue();
  });
  await page.reload({ waitUntil: "commit" });
  const splash = page.locator("#splash");
  await expect(splash).toBeVisible();
  await page.waitForTimeout(700);
  await page.screenshot({ path: "e2e/.results/splash-admin.png" });
  await expect(page.getByRole("button", { name: "Menyu", exact: true })).toBeVisible();
  await expect(splash).toBeHidden();
});
