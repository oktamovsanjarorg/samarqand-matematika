import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, createStudent, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-300: Davomatda oylik jadval oʻrniga «Davomat statistikasi» havolasi; statistikada shu guruh jadvali", async ({
  page,
  request,
}) => {
  // Bo'sh bazada Statistika "Hali oʻquvchi yoʻq" ko'rsatadi: spec oldingi testlar qoldirgan o'quvchiga tayanmasin
  await createStudent(request, { fullName: "Davstat Oquvchi" });
  const admin = await adminHeaders(request);
  const name = `${E2E_PREFIX}Davstat ${Date.now()}`;
  const { id } = await apiPost<{ id: string }>(request, "/admin/groups", admin, { name, schedule: null });
  await loginAdmin(page, request, `attendance?group=${id}`);
  await expect(page.getByLabel("Oylik davomat")).toHaveCount(0);
  await page.getByRole("link", { name: "Davomat statistikasi" }).click();
  await expect(page).toHaveURL(new RegExp(`/stats\\?bolim=davomat&group=${id}`));
  await expect(page.getByRole("tab", { name: "Davomat" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("group", { name: "Guruh" }).getByRole("button", { name })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const report = page.getByLabel("Oylik davomat");
  await expect(report).toContainText("Bu oyda davomat belgilanmagan");
  // Oy sahifa tepasidan boshqariladi: jadvalda alohida oy tanlovi yo'q
  await expect(report.getByLabel("Oy")).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-stats-attendance.png", fullPage: true });
});
