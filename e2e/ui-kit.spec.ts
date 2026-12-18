import { expect, test } from "@playwright/test";
import { violations } from "./axe";

const KIT = "http://127.0.0.1:5190/_kit";

test("R-01: /_kit dizayn tizimi kirishsiz ochiladi, Commissioner shrifti va axe toza", async ({ page }) => {
  await page.goto(KIT);
  await expect(page.getByRole("heading", { name: "Dizayn tizimi" })).toBeVisible();
  // U+02BB ham Commissioner'dan chiziladi (Manrope'da yo'q edi)
  await expect
    .poll(() => page.evaluate(() => document.fonts.check('16px "Commissioner Variable"', "oʻgʻ")))
    .toBe(true);
  expect(await page.locator("body").evaluate((el) => getComputedStyle(el).fontFamily)).toContain(
    "Commissioner Variable",
  );
  await expect(
    page.getByRole("list", { name: "5 darsdan 4 tasiga keldi, bittasiga kechikdi" }),
  ).toBeVisible();
  await expect(page.locator('[data-testid="kit-panjara"] [data-status]')).toHaveCount(5);
  // Qatorlar orasida chiziq: birinchisida yo'q, keyingilarida bor
  const lines = await page
    .locator('[data-testid="kit-list"] li')
    .evaluateAll((els) => els.map((el) => getComputedStyle(el, "::before").display));
  expect(lines).toEqual(["none", "block", "block"]);
  // Gorizontal toshish yo'q (360px telefon)
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  expect(await violations(page, "/_kit")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/ui-kit.png", fullPage: true });
});

test("R-01: Segment strelka bilan, Chips aria-pressed, Sheet Esc bilan yopiladi va fokus qaytadi", async ({
  page,
}) => {
  await page.goto(KIT);
  const tabs = page.getByRole("tablist", { name: "Boʻlim" });
  await tabs.getByRole("tab", { name: "Testlar" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Davomat" })).toHaveAttribute("aria-selected", "true");
  await expect(tabs.getByRole("tab", { name: "Davomat" })).toBeFocused();

  const chip = page.getByRole("button", { name: /Kelmagan/ });
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");

  const opener = page.getByRole("button", { name: "Naqd toʻlov oynasi" });
  await opener.click();
  const sheet = page.getByRole("dialog", { name: "Naqd toʻlov" });
  await expect(sheet).toBeVisible();
  expect(await violations(page, "/_kit sheet")).toEqual([]);
  await page.screenshot({ path: "e2e/.results/ui-kit-sheet.png" });
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(opener).toBeFocused();
});
