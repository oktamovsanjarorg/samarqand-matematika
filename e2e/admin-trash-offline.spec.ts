import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-260, BR-C06: o'chirilgan offline test axlat qutisidan natijalari bilan tiklanadi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const title = `${E2E_PREFIX}Axlat offline ${Date.now()}`;
  const t = await apiPost<{ id: string }>(request, "/admin/offline-tests", admin, {
    title,
    date: "2026-12-01",
    csv: "Ism;Q1;Q2\nBirinchi Qator;1;0\nIkkinchi Qator;1;1\n",
    sections: [],
  });

  await loginAdmin(page, request, `offline/${t.id}`);
  await page.getByRole("button", { name: "Testni oʻchirish" }).click();
  await expect(page.getByTestId("delete-offline")).toContainText(
    "30 kun ichida «Axlat qutisi»dan tiklash mumkin",
  );
  await page.getByRole("button", { name: "Ha, oʻchirish" }).click();
  await expect(page).toHaveURL(/\/admin\/offline$/);
  await expect(page.getByText(title)).toBeHidden();

  await page.goto("http://127.0.0.1:5191/admin/trash");
  const row = page.getByTestId("trash-row").filter({ hasText: title });
  await expect(row).toContainText("Offline test");
  await expect(row).toContainText("30 kundan keyin butunlay oʻchadi");
  await expect(row.getByRole("button", { name: "Butunlay oʻchirish" })).toBeVisible();
  await page.screenshot({ path: "e2e/.results/admin-trash-offline.png", fullPage: true });
  await row.getByRole("button", { name: "Tiklash" }).click();
  await expect(row).toBeHidden();

  await page.goto(`http://127.0.0.1:5191/admin/offline/${t.id}`);
  await expect(page.getByText("Birinchi Qator")).toBeVisible();
});
