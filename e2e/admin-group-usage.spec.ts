import { expect, test, type Locator } from "@playwright/test";
import { adminHeaders, apiPost, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

const indexOf = async (chips: Locator, name: string) =>
  (await chips.allTextContents()).findIndex((t) => t.includes(name));

test("T-297: oʻquvchilar sahifasida koʻp bosilgan guruh chipi oldinga chiqadi", async ({ page, request }) => {
  const admin = await adminHeaders(request);
  const stamp = Date.now();
  const [a, b] = [`${E2E_PREFIX}Usage A ${stamp}`, `${E2E_PREFIX}Usage B ${stamp}`];
  await apiPost(request, "/admin/groups", admin, { name: a, schedule: null });
  const { id } = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name: b, schedule: null });
  await loginAdmin(page, request, "students");
  const chips = page.getByRole("group", { name: "Guruhlar" }).getByRole("button");
  const openFilters = () => page.getByRole("button", { name: "Filtr va saralash" }).click();
  await openFilters();
  await expect(chips.filter({ hasText: b })).toBeVisible();
  for (let i = 0; i < 3; i++) {
    await chips.filter({ hasText: b }).click();
    await expect(page).toHaveURL(new RegExp(`group=${id}`));
    await chips.first().click();
  }
  await page.reload();
  await openFilters();
  await expect(chips.filter({ hasText: a })).toBeVisible();
  // B uch marta bosildi: hech qachon bosilmagan A dan oldin va "Hamma guruh"dan keyin birinchi
  expect(await indexOf(chips, b)).toBe(1);
  expect(await indexOf(chips, b)).toBeLessThan(await indexOf(chips, a));
  await page.screenshot({ path: "e2e/.results/admin-group-usage.png" });
});
