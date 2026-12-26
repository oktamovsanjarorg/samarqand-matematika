import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-099, BR-C06: o'chirilgan dars axlat qutisidan konspekti bilan tiklanadi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const stamp = Date.now();
  const course = `${E2E_PREFIX}Axlat ${stamp}`;
  const c = await apiPost<{ id: string }>(request, "/admin/courses", admin, { title: course });
  const t = await apiPost<{ id: string }>(request, `/admin/courses/${c.id}/topics`, admin, {
    title: "Kasrlar",
  });
  const lesson = `Tasodifan oʻchgan dars ${stamp}`;
  const l = await apiPost<{ id: string }>(request, `/admin/topics/${t.id}/lessons`, admin, { title: lesson });
  await request.patch(`http://127.0.0.1:4300/api/admin/lessons/${l.id}`, {
    headers: admin,
    data: { body: "Muhim konspekt" },
  });

  await loginAdmin(page, request, "content");
  await page.getByRole("button", { name: `${lesson}: oʻchirish` }).click();
  await page.getByRole("button", { name: "Oʻchirilsinmi?" }).click();
  await expect(page.getByText(lesson)).toBeHidden();

  await page.goto("http://127.0.0.1:5191/admin/trash");
  const row = page.getByTestId("trash-row").filter({ hasText: lesson });
  await expect(row).toContainText("Dars");
  await expect(row).toContainText(`${course} · Kasrlar`);
  await expect(row).not.toContainText("yana");
  await expect(row.getByRole("button", { name: "Butunlay oʻchirish" })).toHaveCount(0);
  await page.screenshot({ path: "e2e/.results/admin-trash.png", fullPage: true });
  await row.getByRole("button", { name: "Tiklash" }).click();
  await expect(row).toBeHidden();

  await page.goto("http://127.0.0.1:5191/admin/content");
  await page.getByRole("link", { name: lesson }).click();
  await expect(page.getByLabel("Konspekt")).toHaveValue("Muhim konspekt");
});

test("T-412: oʻchirilgan tez test axlat qutisidan tiklanadi", async ({ page, request }) => {
  const admin = await adminHeaders(request);
  const title = `${E2E_PREFIX}Tez axlat ${Date.now()}`;
  const made = await apiPost<{ id: string }>(request, "/admin/quick-tests", admin, {
    title,
    questionCount: 2,
    sections: [{ from: 1, to: 2, type: "choice", options: 4, points: 1 }],
  });
  const url = `http://127.0.0.1:4300/api/admin/quick-tests/${made.id}`;
  expect((await request.delete(url, { headers: admin })).status()).toBe(204);

  await loginAdmin(page, request, "trash");
  const row = page.getByTestId("trash-row").filter({ hasText: title });
  await expect(row).toContainText("Tez test");
  await page.screenshot({ path: "e2e/.results/admin-trash-quick.png", fullPage: true });
  await row.getByRole("button", { name: "Tiklash" }).click();
  await expect(row).toBeHidden();
  expect((await request.get(url, { headers: admin })).status()).toBe(200);
  expect((await request.delete(url, { headers: admin })).status()).toBe(204);
});
