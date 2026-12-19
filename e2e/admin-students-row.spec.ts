import { expect, test } from "@playwright/test";
import { createStudent, loginAdmin } from "./api";

test("R-08: ro'yxatda faqat muammo belgilanadi, o'chirish qatorda yo'q (kartaning ichida)", async ({
  page,
  request,
}) => {
  const name = `Qator ${Math.random().toString(36).slice(2, 7).replace(/\d/g, "x")}ov`;
  await createStudent(request, { groupless: true, fullName: name, phone: "998901110077" });
  await loginAdmin(page, request, "students");
  await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
  const row = page.getByTestId("student").filter({ hasText: name });
  await expect(row).toHaveCount(1);
  // Yangi kirgan: bitta belgi (qabul qilinmagan), boshqa teglar va tugmalar yo'q
  await expect(row).toContainText("qabul qilinmagan");
  await expect(row).toContainText("guruhsiz · +998901110077");
  await expect(row.getByRole("button")).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-students-row.png", fullPage: true });
});

test("R-08: kompyuterda jadval va yonida qisqa karta", async ({ page, request }) => {
  const name = `Jadval ${Math.random().toString(36).slice(2, 7).replace(/\d/g, "x")}ov`;
  await createStudent(request, { groupless: true, fullName: name, phone: "998901110079" });
  await page.setViewportSize({ width: 1366, height: 860 });
  await loginAdmin(page, request, "students");
  await page.getByPlaceholder("Ism, username yoki telefon").fill(name);
  const row = page.getByTestId("student").filter({ hasText: name });
  await expect(row).toContainText("+998901110079");
  await row.getByRole("cell", { name: "guruhsiz" }).click();
  const preview = page.getByTestId("student-preview");
  await expect(preview.getByRole("heading", { name })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-students-desktop.png" });
  await preview.getByRole("link", { name: "Toʻliq kartani ochish" }).click();
  await expect(page).toHaveURL(/\/admin\/students\/[a-z0-9]+$/);
});
