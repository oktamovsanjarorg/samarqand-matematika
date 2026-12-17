import { expect, test } from "@playwright/test";
import { loginAdmin } from "./api";

test("T-060, R-06: telefonda pastki tab va Yana orqali bo'limga o'tadi, kompyuterda yon panel", async ({
  page,
  request,
}) => {
  await loginAdmin(page, request, "content");
  const nav = page.getByRole("navigation", { name: "Boʻlimlar" });
  const bottom = page.getByRole("navigation", { name: "Pastki menyu" });
  await expect(nav).toBeHidden();
  await bottom.getByRole("link", { name: "Yana" }).click();
  await expect(nav.getByRole("link", { name: "AI yordamchi" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-menu-mobile.png" });
  await bottom.getByRole("link", { name: "Guruhlar", exact: true }).click();
  await expect(nav).toBeHidden();
  await expect(page.getByRole("heading", { name: "Guruhlar" })).toBeVisible();

  await page.setViewportSize({ width: 1366, height: 860 });
  await expect(nav.getByRole("link", { name: "Guruhlar", exact: true })).toHaveClass(/bg-brand/);
  await expect(bottom).toBeHidden();
  await page.screenshot({ path: "e2e/.results/admin-desktop.png" });
});

test("T-273: kompyuterda yon panel yig'iladi (faqat belgilar), tanlov qayta ochilganda eslab qolinadi", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1366, height: 860 });
  await loginAdmin(page, request, "groups");
  const nav = page.getByRole("navigation", { name: "Boʻlimlar" });
  await expect(nav.getByText("Guruhlar", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Menyuni yigʻish" }).click();
  const link = nav.getByRole("link", { name: "Guruhlar", exact: true });
  await expect(link).toHaveClass(/bg-brand/);
  await expect(nav.getByText("Guruhlar", { exact: true })).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-desktop-collapsed.png" });
  await page.reload();
  await nav.getByRole("link", { name: "Bot foydalanuvchilar", exact: true }).click();
  await expect(page).toHaveURL(/\/students/);
  await page.getByRole("button", { name: "Menyuni yoyish" }).click();
  await expect(nav.getByText("Bot foydalanuvchilar", { exact: true })).toBeVisible();
});
