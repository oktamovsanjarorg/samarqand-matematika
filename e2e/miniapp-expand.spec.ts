import { expect, test } from "@playwright/test";
import { createStudent } from "./api";
import { openAsTelegram } from "./telegram";

const isFull = () =>
  (window as unknown as { Telegram: { WebApp: { isFullscreen: boolean } } }).Telegram.WebApp.isFullscreen;

test("kompyuterdagi Telegram'da to'liq ekran tugmasi: kiradi va qaytadi; telefon va eski Telegram'da yo'q", async ({
  page,
  request,
}) => {
  const s = await createStudent(request, { fullName: "Katta Oyna", phone: "998901112301" });
  const user = { id: s.tg, first_name: "Katta" };
  await page.setViewportSize({ width: 1280, height: 720 });
  await openAsTelegram(page, user, "/", { platform: "tdesktop" });
  const bar = page.getByTestId("fullscreen-toggle");
  await expect(bar).toBeVisible();
  await page.screenshot({ path: "e2e/.results/miniapp-fullscreen-off.png" });
  await bar.getByRole("button", { name: "To'liq ekran" }).click();
  await expect.poll(() => page.evaluate(isFull)).toBe(true);
  await expect(bar.getByRole("button", { name: "Oynaga qaytish" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/miniapp-fullscreen-on.png" });
  await bar.getByRole("button", { name: "Oynaga qaytish" }).click();
  await expect.poll(() => page.evaluate(isFull)).toBe(false);
  await expect(bar.getByRole("button", { name: "To'liq ekran" })).toBeVisible();

  await openAsTelegram(page, user, "/", { platform: "android" });
  await expect(page.getByRole("navigation", { name: "Pastki menyu" })).toBeVisible();
  await expect(page.getByTestId("fullscreen-toggle")).toHaveCount(0);

  await openAsTelegram(page, user, "/", { platform: "tdesktop", oldClient: true });
  await expect(page.getByRole("navigation", { name: "Pastki menyu" })).toBeVisible();
  await expect(page.getByTestId("fullscreen-toggle")).toHaveCount(0);
});
