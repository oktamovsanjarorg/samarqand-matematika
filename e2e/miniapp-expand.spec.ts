import { expect, test } from "@playwright/test";
import { createStudent } from "./api";
import { openAsTelegram } from "./telegram";

test("kompyuterdagi Telegram'da «Kengaytirish» to'liq ekranga o'tkazadi; telefonda chiqmaydi", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Katta Oyna", phone: "998901112301" });
  await page.setViewportSize({ width: 420, height: 640 });
  await openAsTelegram(page, { id: s.tg, first_name: "Katta" }, "/", { platform: "tdesktop" });
  const banner = page.getByTestId("expand-banner");
  await expect(banner).toBeVisible();
  await page.screenshot({ path: "e2e/.results/miniapp-expand.png" });
  await banner.getByRole("button", { name: "Kengaytirish" }).click();
  await expect(banner).toHaveCount(0);
  const full = () =>
    (window as unknown as { Telegram: { WebApp: { isFullscreen: boolean } } }).Telegram.WebApp.isFullscreen;
  expect(await page.evaluate(full)).toBe(true);

  await openAsTelegram(page, { id: s.tg, first_name: "Katta" }, "/", { platform: "android" });
  await expect(page.getByRole("navigation", { name: "Pastki menyu" })).toBeVisible();
  await expect(page.getByTestId("expand-banner")).toHaveCount(0);
});
