import { expect, test } from "@playwright/test";
import { adminHeaders, adminNav, apiPost, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-296: tugatilgan guruh roʻyxatda pastda, tanlovlarda chiqmaydi", async ({ page, request }) => {
  const admin = await adminHeaders(request);
  const stamp = Date.now();
  const live = `${E2E_PREFIX}Faol ${stamp}`;
  const done = `${E2E_PREFIX}Tugagan ${stamp}`;
  await apiPost(request, "/admin/groups", admin, { name: live, schedule: null });
  const { id } = await apiPost<{ id: string }>(request, "/admin/groups", admin, {
    name: done,
    schedule: null,
  });

  await loginAdmin(page, request, `groups/${id}?bolim=sozlash`);
  await page.getByRole("button", { name: "Guruhni tugatish" }).click();
  await expect(page.getByRole("button", { name: "Qayta ochish" })).toBeVisible();

  await adminNav(page, "Guruhlar");
  const finished = page.getByTestId("finished-groups");
  await expect(page.getByTestId("group").filter({ hasText: live })).toBeVisible();
  await expect(page.getByTestId("group").filter({ hasText: done })).toBeHidden();
  await finished.getByText(/Tugatilgan guruhlar/).click();
  await expect(finished.getByTestId("group").filter({ hasText: done })).toContainText("Tugatilgan");
  await page.screenshot({ path: "e2e/.results/admin-groups-finished.png", fullPage: true });

  await adminNav(page, "Bot foydalanuvchilar");
  await page.getByRole("button", { name: "Filtr va saralash" }).click();
  const chips = page.getByRole("group", { name: "Guruhlar" });
  await expect(chips).toContainText(live);
  await expect(chips).not.toContainText(done);

  await loginAdmin(page, request, "broadcast");
  const select = page.getByRole("combobox", { name: "Guruh" });
  await expect(select.locator("option", { hasText: live })).toHaveCount(1);
  await expect(select.locator("option", { hasText: done })).toHaveCount(0);
});
