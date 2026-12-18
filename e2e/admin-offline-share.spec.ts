import { expect, test } from "@playwright/test";
import { adminHeaders, apiPost, loginAdmin } from "./api";
import { E2E_PREFIX } from "./telegram";

test("T-266: offline test natijasi kanal uchun: reyting rasmi, post matni va o'quvchi kartasi rasmi", async ({
  page,
  request,
}) => {
  const admin = await adminHeaders(request);
  const title = `${E2E_PREFIX}Kanal ${Date.now()}`;
  const t = await apiPost<{ id: string }>(request, "/admin/offline-tests", admin, {
    title,
    date: "2026-12-04",
    csv: "Ism;Q1;Q2;Q3\nKarimov Aziz;1;1;1\nOlimova Dilnoza;1;0;1\nSobirov Jasur;0;0;1\n",
    sections: [],
  });
  await loginAdmin(page, request, `offline/${t.id}`);
  await page.getByTestId("offline-share-row").click();
  const box = page.getByTestId("offline-share");
  const post = box.getByTestId("post-text");
  await expect(post).toContainText(`📊 ${title}`);
  await expect(post).toContainText("🥇 Karimov A.");
  await expect(post).toContainText("Olimova D.");
  await box.getByRole("button", { name: "Hammasi" }).click();
  await expect(post).toContainText("Sobirov J.");
  await page.screenshot({ path: "e2e/.results/admin-offline-share.png" });

  const [png] = await Promise.all([
    page.waitForEvent("download"),
    box.getByRole("button", { name: "Rasmni yuklab olish" }).click(),
  ]);
  expect(png.suggestedFilename()).toMatch(/Kanal \d+ Hammasi\.png$/);
  await png.saveAs("e2e/.results/offline-ranking-image.png");
  const bytes = await (await png.createReadStream()).toArray();
  expect(Buffer.concat(bytes).subarray(1, 4).toString()).toBe("PNG");

  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Oʻquvchilar" }).click();
  await page.getByTestId("offline-row").filter({ hasText: "Karimov Aziz" }).getByText("Karimov Aziz").click();
  const [card] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Natija kartasini rasm qilib olish" }).click(),
  ]);
  expect(card.suggestedFilename()).toMatch(/^Karimov Aziz .*\.png$/);
  await card.saveAs("e2e/.results/offline-card-image.png");
});
