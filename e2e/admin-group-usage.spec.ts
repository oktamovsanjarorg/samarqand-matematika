import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-297: oʻquvchilar sahifasida koʻp bosilgan guruh chipi oldinga chiqadi", async ({ page, request }) => {
  const admin = await adminHeaders(request);
  const name = `${E2E_PREFIX}Zz Oxirgi ${Date.now()}`;
  const { id } = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name, schedule: null });
  await loginAdmin(page, request, "students");
  const chips = page.getByLabel("Guruhlar").getByRole("button");
  await expect(chips.nth(1)).not.toContainText(name);
  for (let i = 0; i < 3; i++) {
    await chips.filter({ hasText: name }).click();
    await expect(page).toHaveURL(new RegExp(`group=${id}`));
    await chips.first().click();
  }
  await page.reload();
  // "Hammasi"dan keyin birinchi bo'lib shu guruh turadi
  await expect(chips.nth(1)).toContainText(name);
  await page.screenshot({ path: "e2e/.results/admin-group-usage.png" });
});
