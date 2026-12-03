import { expect, test, type Page } from "@playwright/test";
import { createStudent } from "./api";
import { openAsTelegram } from "./telegram";

/** Pastki menyuning pastki cheti ekran pastidan qancha uzoqda (0 = joyida) */
const gapFromBottom = (page: Page) =>
  page.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Pastki menyu"]');
    return nav ? Math.round(innerHeight - nav.getBoundingClientRect().bottom) : -1;
  });

test("T-250: Mini App pastki menyusi pastda qotib turadi, klaviatura ochilganda yashirinadi", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Menyu Sinov", phone: "998901110088" });
  await openAsTelegram(page, { id: s.tg, first_name: "Menyu" }, "/profile");
  const nav = page.getByRole("navigation", { name: "Pastki menyu" });
  await expect(nav.getByRole("link", { name: "Profil" })).toBeVisible();
  expect(await gapFromBottom(page)).toBe(0);
  // Telegram pastga surganda oynani yig'masin
  expect(await page.evaluate(() => (window as { __swipesOff?: boolean }).__swipesOff)).toBe(true);

  // Hujjat ham, sahifa ham aylantirilsa: menyu joyidan siljimaydi
  await page.mouse.wheel(0, 2000);
  await page.evaluate(() => window.scrollBy(0, 500));
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await gapFromBottom(page)).toBe(0);
  await page.screenshot({ path: "e2e/.results/miniapp-bottom-nav.png" });

  // Maydonga fokus, lekin klaviatura yo'q (kompyuter): menyu joyida, sahifa siljimaydi
  await page.evaluate(() => {
    const input = document.createElement("input");
    input.setAttribute("aria-label", "sinov maydoni");
    document.querySelector("main")?.prepend(input);
  });
  const field = page.getByLabel("sinov maydoni");
  await field.focus();
  await expect(nav).toBeVisible();

  // Telefon klaviaturasi ochildi (ekran pastdan kichraydi): menyu klaviatura ustiga chiqmaydi
  const size = page.viewportSize();
  if (!size) throw new Error("viewport yo'q");
  await page.setViewportSize({ width: size.width, height: size.height - 300 });
  await expect(nav).toBeHidden();
  await page.setViewportSize(size);
  await field.blur();
  await expect(nav).toBeVisible();
  expect(await gapFromBottom(page)).toBe(0);
});
