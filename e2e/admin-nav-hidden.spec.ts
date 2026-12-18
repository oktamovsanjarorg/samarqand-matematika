import { expect, test } from "@playwright/test";
import { loginAdmin } from "./api";

const ADMIN = "http://127.0.0.1:5191/admin";

test("T-213: menyuda Kontent, Haftalik, Mock va Jurnal yo'q; sahifalar manzil bilan ochiladi", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 1366, height: 860 });
  await loginAdmin(page, request);
  const side = page.getByRole("navigation", { name: "Boʻlimlar" });
  await expect(side.getByRole("link", { name: "Sozlamalar", exact: true })).toBeVisible();
  for (const hidden of ["Kontent", "Haftalik", "Mock", "Jurnal"]) {
    await expect(side.getByRole("link", { name: hidden, exact: true })).toHaveCount(0);
  }
  await page.screenshot({ path: "e2e/.results/admin-nav-hidden.png" });

  // Jurnal butunlay olib tashlangan: eski manzil bosh sahifaga qaytaradi
  await page.goto(`${ADMIN}/audit`);
  await expect(page).toHaveURL(/\/admin\/?$/);
  await expect(page.getByRole("heading", { name: "Jurnal" })).toHaveCount(0);

  // Yashirilgan bo'limlar manzil bilan ishlayveradi
  // R-10: haftalik va mock ro'yxati "Testlar" ichida
  for (const old of ["weekly", "mocks", "offline"]) {
    await page.goto(`${ADMIN}/${old}`);
    await expect(page).toHaveURL(/\/admin\/tests$/);
    await expect(page.getByRole("heading", { level: 1, name: "Testlar" })).toBeVisible();
  }
  await page.goto(`${ADMIN}/content`);
  await expect(page.getByRole("heading", { level: 1, name: "Kontent" })).toBeVisible();
});
